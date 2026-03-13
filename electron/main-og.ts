// @ts-nocheck
import { app, BrowserWindow, ipcMain } from 'electron'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { connect } from 'puppeteer-real-browser'
import { appConfig } from './config'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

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
        waitUntil: 'networkidle2',
        timeout: 60000 
      })

      await new Promise(resolve => setTimeout(resolve, 8000))

      // login process
      await page.type('#username', acc.username);
      await new Promise(resolve => setTimeout(resolve, 1000));
      await page.type('#password', acc.password);
      await new Promise(resolve => setTimeout(resolve, 1000));

      await page.waitForSelector('label[for="aritmetika"]');
      const questionText = await page.$eval('label[for="aritmetika"]', el => el.textContent?.trim() || '');
      const numbers = questionText.match(/\d+/g);

      // solve aritmatika numbers login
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

      await new Promise(resolve => setTimeout(resolve, 5000));

      // try{
      //   const tombolLogin = await page.waitForSelector('#login', { timeout: 2000 });

      //   if (tombolLogin) {
      //     await Promise.all([
      //         page.click('#login'),
      //         page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 2000 }).catch(() => {})
      //     ]);
      //   }
        
      // }catch(error){
      //   console.log(error)
      // }

      // Menu Antrean
      const selectorTombol = 'a[href*="/antrean"]';
      await page.waitForSelector(selectorTombol, { timeout: 1000 });
      await page.click(selectorTombol);

      // Pilih Lokasi
      await page.waitForSelector('select#site', { timeout: 1000 });
      await new Promise(resolve => setTimeout(resolve, 1000));
      await page.select('select#site', acc.butikId);

      // Submit lokasi
      const selectorTombolSubmit = 'button.btn-primary.btn-block';
      await page.waitForSelector(selectorTombolSubmit, { timeout: 1000 });
      await page.click(selectorTombolSubmit);

      // Pilih waktu kedatangan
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

      // Proses ini baru jalan kalau jadwalnya (option ke-2) beneran sudah ada di DOM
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