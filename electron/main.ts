// @ts-nocheck
import { app, BrowserWindow, ipcMain } from 'electron'
import { fileURLToPath } from 'node:url'
import { Solver } from '@2captcha/captcha-solver';
import path from 'node:path'
import { connect } from 'puppeteer-real-browser'
import { appConfig } from './config'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const solver = new Solver("ce5bc33acf7c3620a671200533eab697");

// Setup Path
process.env.APP_ROOT = path.join(__dirname, '..')
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')
process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL 
  ? path.join(process.env.APP_ROOT, 'public') 
  : RENDERER_DIST

let win: BrowserWindow | null = null

function createWindow() {
  win = new BrowserWindow({ 
    icon: path.join(process.env.VITE_PUBLIC, 'electron-vite.svg'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // Feedback ke Renderer saat berhasil load
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', new Date().toLocaleString())
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    const indexPath = path.join(__dirname, '../dist/index.html')

    win.loadFile(indexPath).catch((err) => {
      console.error("Gagal memuat file:", err)
      console.log("Path yang dicari:", indexPath)
    })

    win.webContents.openDevTools()
  }
}



// --- Logic Bot ---
async function handleBotProcess(_event: any, payload: any[]) {

  for (const acc of payload) {
    let browserInstance: any = null

    try {
      console.log(`Memproses akun: ${acc.username || 'Unknown'}`)
      
      const { browser, page } = await connect({
        headless: false,
        args: ['--start-maximized', '--disable-blink-features=AutomationControlled'],
        customConfig: {},
        turnstile: true,
        disableXvfb: false,
        ignoreAllFlags: false
      })

      browserInstance = browser

      // WAJIB di-await agar tidak langsung skip/close
      await page.goto(appConfig.url, { 
        waitUntil: 'networkidle2'
      })

      console.log(`[${acc.username}] Mencari Sitekey Cloudflare...`)

      await new Promise((resolve) => setTimeout(resolve, 6000))

      const siteKey = await page.evaluate(() => {
        // Mencari elemen div yang memiliki atribut data-sitekey
        const turnstileElement = document.querySelector('[data-sitekey]');
        if (turnstileElement) {
          return turnstileElement.getAttribute('data-sitekey');
        }
        
        // Jika tidak ada di div, terkadang ada di script konfigurasi global
        // Kita bisa mencoba mencari string yang polanya mirip sitekey Cloudflare (0x4AAAA...)
        const scripts = Array.from(document.querySelectorAll('script'));
        for (const script of scripts) {
          const match = script.innerText.match(/0x4[A-Za-z0-9_-]{21}/);
          if (match) return match[0];
        }
        
        return null;
      });

      if(siteKey){
        console.log('sitekey', siteKey)
      }

      await new Promise((resolve) => setTimeout(resolve, 6000))

      console.log(`[${acc.username}] Memulai proses pengisian form login...`);
      await page.waitForSelector('input[name="username"]', { timeout: 2000 });
      await page.type('input[name="username"]', acc.username);
      await page.type('input[name="password"]', acc.password);

      await page.waitForSelector('label[for="aritmetika"]');
      const questionText = await page.$eval('label[for="aritmetika"]', el => el.textContent?.trim() || '');
      const numbers = questionText.match(/\d+/g);


      if(numbers && numbers.length >=2) {
        const num1 = parseInt(numbers[0] || "0", 10);
        const num2 = parseInt(numbers[1] || "0", 10);
        
        let answer = 0;
        const textLower = questionText.toLowerCase();
            
        if (textLower.includes('tambah')) answer = num1 + num2;
        else if (textLower.includes('kali')) answer = num1 * num2;
        else if (textLower.includes('kurang')) answer = num1 - num2;

        await page.waitForSelector('#aritmetika');
        await page.type('#aritmetika', answer.toString());
      }

      try{
        await Promise.all([
          page.waitForNavigation({waitUntil: 'networkidle2', timeout: 30000}),
          page.click('#login')
        ])

        console.log('berhasil login!')
      }catch(e){
        console.log('Gagal menemukan tombol login')
      }

      await new Promise(resolve => setTimeout(resolve, 2000))

      const selectorTombol = 'a[href*="/antrean"]';
      await page.waitForSelector(selectorTombol, { timeout: 1000 });
      await page.click(selectorTombol);

      await new Promise(resolve => setTimeout(resolve, 1000))

      await page.waitForSelector('select#site', { timeout: 1000 });
      await new Promise(resolve => setTimeout(resolve, 1000));
      await page.select('select#site', acc.butikId);

      // Submit lokasi
      const selectorTombolSubmit = 'button.btn-primary.btn-block';
      await page.waitForSelector(selectorTombolSubmit, { timeout: 1000 });
      await page.click(selectorTombolSubmit);

      let isElementWakda = false;

      while (!isElementWakda) {
        try {
          await page.waitForSelector('#wakda option:nth-child(2)', { timeout: 2000 });
          isElementWakda = true;
          
        } catch (error) {
          console.log("Jadwal belum tersedia, tunggu 15 detik lalu refresh...");
          await new Promise(resolve => setTimeout(resolve, 5000));
          await page.reload({ waitUntil: 'networkidle2' });
        }
      }

      const firstValue = await page.evaluate(() => {
        const selectElement = document.querySelector('#wakda');
        const options = selectElement.querySelectorAll('option');

        // Pastikan kita ambil option index 1 (data jadwal pertama)
        // Kalau valuenya tidak kosong, kembalikan nilainya
        return options.length > 1 ? options[1].value : null;
      });

      if (firstValue) {
        await page.select('#wakda', firstValue);
        console.log(`Berhasil memilih value: ${firstValue}`);
        await new Promise(resolve => setTimeout(resolve, 2000))
        // selector ambil antrean
        const selectorAmbilAntrean = 'button.btn-warning.rounded';
        await page.click(selectorAmbilAntrean)

        // todo
        // skema 1: tembak ke api ambil antrean dan bug trace hasilnya
        // skema 2: ambil token dan csrf name dari halaman sesudah ambil antrean yaitu verif antrean

      } else {
        console.log('Gagal mendapatkan value dari dropdown.');
      }


      } catch (error) {
        console.error(`Error saat memproses akun:`, error)
      } finally {
        if (browserInstance) {
          // await browserInstance.close() 
        }
      }
  }
}

// --- App Lifecycle ---
app.whenReady().then(() => {
  // Listener IPC
  ipcMain.on('set-bot', handleBotProcess)

  createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})