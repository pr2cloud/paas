import { useEffect, useState } from 'react';

interface HealthResponse {
  status: string;
  env: string;
  timestamp: string;
}

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  useEffect(() => {
    fetch(`${apiUrl}/health`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setHealth)
      .catch((err) => setError(err.message));
  }, [apiUrl]);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 600, margin: '4rem auto', padding: '0 1rem' }}>
      <h1>πr² Cloud — Web Uygulaması</h1>
      <p><strong>Hedef API:</strong> <code>{apiUrl}</code></p>

      {error && (
        <div style={{ padding: '1rem', background: '#fee2e2', color: '#991b1b', borderRadius: 8 }}>
          API Bağlantı Hatası: {error}
        </div>
      )}

      {health && (
        <div style={{ padding: '1rem', background: '#dcfce7', color: '#166534', borderRadius: 8 }}>
          <p><strong>Durum:</strong> {health.status}</p>
          <p><strong>Ortam:</strong> {health.env}</p>
          <p><strong>Sunucu Zamanı:</strong> {health.timestamp}</p>
        </div>
      )}
    </main>
  );
}

export default App;
