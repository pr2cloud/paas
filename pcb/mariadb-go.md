# maria db do


```bash
package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const (
	PR2DataRoot      = "/opt/pr2data"
	MariaDBContainer = "sys-mariadb"
	MariaDBImage     = "mariadb:11-lts"
	InternalNetName  = "pr2_internal_net"
)

type DBProvisionResult struct {
	Host     string `json:"db_host"`
	Port     string `json:"db_port"`
	Database string `json:"db_name"`
	Username string `json:"db_user"`
	Password string `json:"db_pass"`
	EnvPath  string `json:"env_path"`
}

var validIdentifier = regexp.MustCompile(`^[a-z0-9_]{2,32}$`)

// ProvisionAddonDatabase sys-mariadb servisini uyandirir, izole DB/kullanici olusturur ve .env yazar.
func ProvisionAddonDatabase(ctx context.Context, addonName string) (*DBProvisionResult, error) {
	cleanName := strings.ToLower(strings.ReplaceAll(strings.TrimSpace(addonName), "-", "_"))
	if !validIdentifier.MatchString(cleanName) {
		return nil, fmt.Errorf("gecersiz eklenti adi (yalnizca kucuk harf, rakam ve alt cizgi): %s", addonName)
	}

	// 1. sys-mariadb konteynerinin calistigindan emin ol (kapaliysa uyandir)
	if err := ensureMariaDBRunning(ctx); err != nil {
		return nil, fmt.Errorf("sys-mariadb baslatilamadi: %w", err)
	}

	// 2. Root parolasini oku (yoksa ilk kurulumda olustur)
	rootPass, err := getOrCreateMariaDBRootPass()
	if err != nil {
		return nil, fmt.Errorf("mariadb root parolasi alinamadi: %w", err)
	}

	dbName := "addon_" + cleanName
	dbUser := "usr_" + cleanName
	dbPass, err := generateHexSecret(16) // 32 karakter guclu parola
	if err != nil {
		return nil, err
	}

	// 3. Yalnizca Docker ic agindan (172.30.%) erisebilen izole DB ve kullanici olustur
	sqlQuery := fmt.Sprintf(`
CREATE DATABASE IF NOT EXISTS %s CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '%s'@'172.30.%%' IDENTIFIED BY '%s';
ALTER USER '%s'@'172.30.%%' IDENTIFIED BY '%s';
GRANT ALL PRIVILEGES ON %s.* TO '%s'@'172.30.%%';
FLUSH PRIVILEGES;`,
		backtickIdent(dbName), dbUser, dbPass, dbUser, dbPass, backtickIdent(dbName), dbUser,
	)

	cmd := exec.CommandContext(ctx, "docker", "exec", "-i", MariaDBContainer, "mariadb", "-u", "root", "-p"+rootPass)
	cmd.Stdin = strings.NewReader(sqlQuery)
	var stderr bytes.Buffer
	cmd.Stderr = &stderr
	if err := cmd.Run(); err != nil {
		return nil, fmt.Errorf("sql calistirma hatasi: %v (%s)", err, stderr.String())
	}

	// 4. Add-on config/.env dosyasini 0600 izniyle yaz
	configDir := filepath.Join(PR2DataRoot, "addons", addonName, "config")
	if err := os.MkdirAll(configDir, 0750); err != nil {
		return nil, fmt.Errorf("config dizini olusturulamadi: %w", err)
	}

	envPath := filepath.Join(configDir, ".env")
	envContent := fmt.Sprintf(
		"# Otomatik uretilen izole veritabani yapilandirmasi\nDB_HOST=%s\nDB_PORT=3306\nDB_NAME=%s\nDB_USER=%s\nDB_PASS=%s\n",
		MariaDBContainer, dbName, dbUser, dbPass,
	)
	if err := os.WriteFile(envPath, []byte(envContent), 0600); err != nil {
		return nil, fmt.Errorf(".env yazilamadi: %w", err)
	}

	return &DBProvisionResult{
		Host:     MariaDBContainer,
		Port:     "3306",
		Database: dbName,
		Username: dbUser,
		Password: dbPass,
		EnvPath:  envPath,
	}, nil
}

// ensureMariaDBRunning sys-mariadb konteynerini yoksa olusturur, durmussa baslatir ve hazir olmasini bekler.
func ensureMariaDBRunning(ctx context.Context) error {
	// Izole ic agin varligini dogrula
	_ = exec.CommandContext(ctx, "docker", "network", "create", "--internal", InternalNetName).Run()

	inspectCmd := exec.CommandContext(ctx, "docker", "inspect", "-f", "{{.State.Status}}", MariaDBContainer)
	out, err := inspectCmd.Output()
	status := strings.TrimSpace(string(out))

	if err != nil {
		// Konteyner henuz olusturulmamis: onbellekteki imajdan olustur
		rootPass, err := getOrCreateMariaDBRootPass()
		if err != nil {
			return err
		}
		dataDir := filepath.Join(PR2DataRoot, "addons", "_mariadb", "data")
		confFile := filepath.Join(PR2DataRoot, "addons", "_mariadb", "conf", "my.cnf")
		_ = os.MkdirAll(dataDir, 0750)

		runCmd := exec.CommandContext(ctx, "docker", "run", "-d",
			"--name", MariaDBContainer,
			"--network", InternalNetName,
			"--memory", "384m",
			"--restart", "unless-stopped",
			"-e", "MARIADB_ROOT_PASSWORD="+rootPass,
			"-v", dataDir+":/var/lib/mysql",
			"-v", confFile+":/etc/mysql/conf.d/custom.cnf:ro",
			MariaDBImage,
			"--character-set-server=utf8mb4",
			"--collation-server=utf8mb4_unicode_ci",
		)
		if runOut, runErr := runCmd.CombinedOutput(); runErr != nil {
			return fmt.Errorf("docker run hatasi: %v (%s)", runErr, string(runOut))
		}
	} else if status != "running" {
		if startOut, startErr := exec.CommandContext(ctx, "docker", "start", MariaDBContainer).CombinedOutput(); startErr != nil {
			return fmt.Errorf("docker start hatasi: %v (%s)", startErr, string(startOut))
		}
	}

	// Saglik kontrolu: MariaDB baglanti kabul edene kadar bekle (maks. 20 sn)
	deadline := time.Now().Add(20 * time.Second)
	for time.Now().Before(deadline) {
		pingCmd := exec.CommandContext(ctx, "docker", "exec", MariaDBContainer, "mariadb-admin", "ping", "-h", "localhost", "--silent")
		if pingCmd.Run() == nil {
			return nil
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(1 * time.Second):
		}
	}
	return fmt.Errorf("mariadb 20 saniye icinde hazir olmadi")
}

func getOrCreateMariaDBRootPass() (string, error) {
	secretPath := filepath.Join(PR2DataRoot, "addons", "_mariadb", "conf", ".root_pass")
	if data, err := os.ReadFile(secretPath); err == nil && len(bytes.TrimSpace(data)) > 0 {
		return string(bytes.TrimSpace(data)), nil
	}
	pass, err := generateHexSecret(20)
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(filepath.Dir(secretPath), 0750); err != nil {
		return "", err
	}
	if err := os.WriteFile(secretPath, []byte(pass+"\n"), 0600); err != nil {
		return "", err
	}
	return pass, nil
}

func generateHexSecret(byteLen int) (string, error) {
	b := make([]byte, byteLen)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func backtickIdent(s string) string {
	return "`" + strings.ReplaceAll(s, "`", "") + "`"
}
```
