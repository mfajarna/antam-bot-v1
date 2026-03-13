import { useState } from 'react'
import './App.css'

function App() {
  const [status, setStatus] = useState('Menunggu action....')
  const [isLoading, setIsLoading] = useState(false)
  
  // State untuk form input
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [selectedButik, setSelectedButik] = useState('1') // Default ke Bandung

  const handleStartBot = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!username || !password) {
      alert("Harap isi username dan password!");
      return;
    }

    setIsLoading(true)
    setStatus("Bot sedang berjalan jangan tutup aplikasi")

    // Data yang dikirim ke Main Process
    const payload = [
        { 
          username: username, 
          password: password,
          butikId: selectedButik 
        }
    ]

    try {
      // Pastikan channel 'set-bot' sudah ada di ipcMain
      await window.electronAPI.processBot(payload)
    } catch (error) {
      console.error(error)
      setStatus('Terjadi kesalahan! Cek console.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div style={{ padding: '40px', fontFamily: 'sans-serif', textAlign: 'center', maxWidth: '500px', margin: '0 auto' }}>
      <h1>Bot Antrean Otomatis V.1</h1>
      
      <p style={{ fontSize: '18px', margin: '20px 0', color: isLoading ? '#ff9800' : '#4caf50' }}>
        Status: <strong>{status}</strong>
      </p>

      <form onSubmit={handleStartBot} style={{ display: 'flex', flexDirection: 'column', gap: '15px', textAlign: 'left' }}>
        
        {/* Input Email */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <label>Email:</label>
          <input 
            type="email" 
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Masukkan email..."
            disabled={isLoading}
            style={{ padding: '10px', borderRadius: '5px', border: '1px solid #ccc' }}
          />
        </div>

        {/* Input Password */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <label>Password:</label>
          <input 
            type="password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan password..."
            disabled={isLoading}
            style={{ padding: '10px', borderRadius: '5px', border: '1px solid #ccc' }}
          />
        </div>

        {/* Select Option Butik */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <label>Pilih Lokasi Butik:</label>
          <select 
            value={selectedButik}
            onChange={(e) => setSelectedButik(e.target.value)}
            disabled={isLoading}
            style={{ padding: '10px', borderRadius: '5px', border: '1px solid #ccc', cursor: 'pointer' }}
          >
            <option value="1">Butik EMAS LM - Bandung</option>
            <option value="17">Butik EMAS LM - Bogor</option>
            <option value="19">Butik EMAS LM - Bekasi</option>
            <option value="3">Butik EMAS LM - Graha Dipta</option>
            <option value="6">Butik EMAS LM - Gedung Antam</option>
            <option value="8">Butik EMAS LM - Setiabudi One</option>
          </select>
        </div>

        <button 
          type="submit"
          disabled={isLoading}
          style={{ 
            marginTop: '10px',
            padding: '15px', 
            fontSize: '18px', 
            fontWeight: 'bold',
            cursor: isLoading ? 'not-allowed' : 'pointer', 
            backgroundColor: isLoading ? '#555' : '#007bff', 
            color: 'white', 
            border: 'none', 
            borderRadius: '8px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
          }}
        >
          {isLoading ? 'SEDANG BERJALAN...' : 'MULAI BOT SEKARANG'}
        </button>
      </form>
    </div>
  )
}

export default App