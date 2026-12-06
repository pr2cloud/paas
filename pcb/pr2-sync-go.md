package main

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// Pr2Catalog merkezi pr2cloud sunucusundan gelen paket bildirimidir.
type Pr2Catalog struct {
	Version     string          `json:"version"`
	GeneratedAt string          `json:"generated_at"`
	Items       []CatalogBundle `json:"items"`
}

type CatalogBundle struct {
	ID          string `json:"id"`           // Ornek: "egitim-portali", "muhasip-api"
	Type        string `json:"type"`         // "static" | "s3-media" | "addon-docker"
	Version     string `json:"version"`      // Ornek: "1.2.0"
	DownloadURL string `json:"download_url"` // .tar.zst arsiv adresi (static ve s3-media icin)
	SHA256      string `json:"sha256"`       // Dosya butunluk ozeti
	TargetName  string `json:"target_name"`  // Subdomain, bucket adi veya container adi
	ImageRef    string `json:"image_ref"`    // Ornek: "://alanadi.com"
	RequiresDB  bool   `json:"requires_db"`  // true ise sys-mariadb otomatik saglanir
	HostPort    string `json:"host_port"`    // Opsiyonel ic yonlendirme portu
}

type LocalSyncState struct {
	Installed map[string]string `json:"installed"` // item.ID -> item.Version
}

// SyncWithPr2Cloud merkezi katalogu kontrol eder ve yalnizca yeni/guncel paketleri indirir.
func SyncWithPr2Cloud(ctx context.Context, catalogURL string, deviceToken string) error {
	client := &http.Client{Timeout: 30 * time.Second}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, catalogURL, nil)
	if err != nil {
		return err
	}
	if deviceToken != "" {
		req.Header.Set("Authorization", "Bearer "+deviceToken)
	}

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("pr2cloud katalog erisim hatasi: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("pr2cloud beklenmeyen durum kodu: %d", resp.StatusCode)
	}

	var catalog Pr2Catalog
	if err := json.NewDecoder(resp.Body).Decode(&catalog); err != nil {
		return fmt.Errorf("katalog JSON ayristirma hatasi: %w", err)
	}

	statePath := filepath.Join(PR2DataRoot, "stack", "sync-state.json")
	state := loadSyncState(statePath)

	for _, item := range catalog.Items {
		if state.Installed[item.ID] == item.Version {
			continue // Surum guncel, atla
		}

		log.Printf("[pr2-sync] Yeni paket uygulaniyor: %s (v%s / %s)", item.ID, item.Version, item.Type)

		switch item.Type {
		case "static":
			destDir := filepath.Join(PR2DataRoot, "static", item.TargetName)
			if err := downloadVerifyAndExtractZst(ctx, item.DownloadURL, item.SHA256, destDir, deviceToken); err != nil {
				log.Printf("[pr2-sync] HATA (%s): %v", item.ID, err)
				continue
			}

		case "s3-media":
			destDir := filepath.Join(PR2DataRoot, "buckets", item.TargetName)
			if err := downloadVerifyAndExtractZst(ctx, item.DownloadURL, item.SHA256, destDir, deviceToken); err != nil {
				log.Printf("[pr2-sync] HATA (%s): %v", item.ID, err)
				continue
			}

		case "addon-docker":
			if err := deployHardenedAddon(ctx, item); err != nil {
				log.Printf("[pr2-sync] HATA (%s): %v", item.ID, err)
				continue
			}
		}

		state.Installed[item.ID] = item.Version
		saveSyncState(statePath, state)
		log.Printf("[pr2-sync] Tamamlandi: %s v%s", item.ID, item.Version)
	}

	return nil
}

// downloadVerifyAndExtractZst arsivi indirir, SHA-256 dogrular ve hedef dizine acar.
func downloadVerifyAndExtractZst(ctx context.Context, url, expectedSHA, destDir, token string) error {
	tmpFile, err := os.CreateTemp("", "pr2pkg-*.tar.zst")
	if err != nil {
		return err
	}
	tmpPath := tmpFile.Name()
	defer os.Remove(tmpPath)

	client := &http.Client{Timeout: 10 * time.Minute}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		tmpFile.Close()
		return err
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}

	resp, err := client.Do(req)
	if err != nil {
		tmpFile.Close()
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		tmpFile.Close()
		return fmt.Errorf("indirme basarisiz HTTP %d", resp.StatusCode)
	}

	hasher := sha256.New()
	if _, err := io.Copy(io.MultiWriter(tmpFile, hasher), resp.Body); err != nil {
		tmpFile.Close()
		return err
	}
	tmpFile.Close()

	actualSHA := hex.EncodeToString(hasher.Sum(nil))
	if expectedSHA != "" && !strings.EqualFold(actualSHA, expectedSHA) {
		return fmt.Errorf("SHA-256 uyusmazligi! Beklenen: %s, Gelen: %s", expectedSHA, actualSHA)
	}

	if err := os.MkdirAll(destDir, 0755); err != nil {
		return err
	}

	// Sistemdeki zstd + tar ile arsivi hedef klasore ac
	extractCmd := exec.CommandContext(ctx, "tar", "--use-compress-program=zstd", "-xf", tmpPath, "-C", destDir)
	if out, err := extractCmd.CombinedOutput(); err != nil {
		return fmt.Errorf("arsiv acma hatasi: %v (%s)", err, string(out))
	}
	return nil
}

// deployHardenedAddon ARM64 imaji ceker, gerekirse DB olusturur ve sikilastirilmis konteyneri baslatir.
func deployHardenedAddon(ctx context.Context, item CatalogBundle) error {
	// 1. ARM64 hazir imaji cek (Cihazda build yok)
	pullCmd := exec.CommandContext(ctx, "docker", "pull", "--platform", "linux/arm64", item.ImageRef)
	if out, err := pullCmd.CombinedOutput(); err != nil {
		return fmt.Errorf("docker pull hatasi: %v (%s)", err, string(out))
	}

	// 2. Add-on veri ve config klasorlerini hazirla
	addonBase := filepath.Join(PR2DataRoot, "addons", item.ID)
	dataDir := filepath.Join(addonBase, "data")
	configDir := filepath.Join(addonBase, "config")
	_ = os.MkdirAll(dataDir, 0750)
	_ = os.MkdirAll(configDir, 0750)

	// 3. Veritabani gerektiriyorsa sys-mariadb uzerinden otomatik sagla
	envFile := filepath.Join(configDir, ".env")
	if item.RequiresDB {
		if _, err := ProvisionAddonDatabase(ctx, item.ID); err != nil {
			return fmt.Errorf("otomatik DB saglama hatasi: %w", err)
		}
	} else if _, err := os.Stat(envFile); os.IsNotExist(err) {
		_ = os.WriteFile(envFile, []byte("# Add-on ortam degiskenleri\n"), 0600)
	}

	// 4. Eski konteyneri kaldir ve sikilastirilmis (Hardened) yeni surumu baslat
	containerName := "addon-" + item.ID
	_ = exec.CommandContext(ctx, "docker", "rm", "-f", containerName).Run()
	_ = exec.CommandContext(ctx, "docker", "network", "create", "--internal", InternalNetName).Run()

	args := []string{
		"run", "-d",
		"--name", containerName,
		"--network", InternalNetName,
		"--user", "1000:1000",
		"--read-only",
		"--security-opt", "no-new-privileges:true",
		"--cap-drop", "ALL",
		"--tmpfs", "/tmp:noexec,nosuid,size=64m",
		"--memory", "256m",
		"--restart", "unless-stopped",
		"--env-file", envFile,
		"-v", dataDir + ":/app/data:rw",
		item.ImageRef,
	}

	runCmd := exec.CommandContext(ctx, "docker", args...)
	if out, err := runCmd.CombinedOutput(); err != nil {
		return fmt.Errorf("konteyner baslatma hatasi: %v (%s)", err, string(out))
	}
	return nil
}

func loadSyncState(path string) LocalSyncState {
	state := LocalSyncState{Installed: make(map[string]string)}
	data, err := os.ReadFile(path)
	if err == nil {
		_ = json.Unmarshal(data, &state)
		if state.Installed == nil {
			state.Installed = make(map[string]string)
		}
	}
	return state
}

func saveSyncState(path string, state LocalSyncState) {
	_ = os.MkdirAll(filepath.Dir(path), 0750)
	if data, err := json.MarshalIndent(state, "", "  "); err == nil {
		_ = os.WriteFile(path, data, 0600)
	}
}

