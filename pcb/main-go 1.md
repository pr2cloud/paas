// 1. Yönetici / Servis Personeli İçin Tek Tıkla MariaDB Oluşturma Uç Noktası
mux.HandleFunc("POST /api/admin/db/provision", func(w http.ResponseWriter, r *http.Request) {
	// Not: Burada mevcut yönetici oturum/yetki kontrolünüzü çağırın
	addonName := r.URL.Query().Get("addon")
	res, err := ProvisionAddonDatabase(r.Context(), addonName)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(res)
})

// 2. Merkezi pr2cloud Katalog Senkronizasyon Tetikleyicisi
mux.HandleFunc("POST /api/admin/sync", func(w http.ResponseWriter, r *http.Request) {
	catalogURL := os.Getenv("PR2CLOUD_CATALOG_URL")
	deviceToken := os.Getenv("PR2CLOUD_DEVICE_TOKEN")
	if err := SyncWithPr2Cloud(r.Context(), catalogURL, deviceToken); err != nil {
		http.Error(w, err.Error(), http.StatusBadGateway)
		return
	}
	w.WriteHeader(http.StatusOK)
	w.Write([]byte(`{"status":"synced"}`))
})

