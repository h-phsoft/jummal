// =====================================================
// برنامج سطح المكتب (Electron): يعرض نفس ملفات الموقع المبنية
// من داخل البرنامج عبر بروتوكول app:// ← دون إنترنت ودون خادم أو قاعدة بيانات
// =====================================================
const {app, BrowserWindow, protocol, net, shell, screen} = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const SCHEME = 'app';
const HOST = 'jummal';

// الملفات المبنية: داخل البرنامج المحزوم (app/) أو من frontend/dist أثناء التطوير
const appRoot = app.isPackaged
  ? path.join(__dirname, 'app')
  : path.join(__dirname, '..', 'frontend', 'dist');

// مجلد بيانات البرنامج باسمه الواضح (فيه السجل وحالة تسريع الرسوم وما يحفظه المستخدم)
app.setPath('userData', path.join(app.getPath('appData'), 'Quran Numerical Studies'));

// =====================================================
// سجل التشغيل: ملف jummal.log في مجلد بيانات البرنامج
// (%APPDATA%\Quran Numerical Studies) لمعرفة سبب أي توقف على جهاز المستخدم
// =====================================================
function logFile() {
  return path.join(app.getPath('userData'), 'jummal.log');
}

function log(...parts) {
  const line = `[${new Date().toISOString()}] ${parts.map(String).join(' ')}
`;
  try {
    const file = logFile();
    fs.mkdirSync(path.dirname(file), {recursive: true});
    // لا يكبر السجل بلا حد: يُبدأ من جديد بعد نصف ميغابايت
    if (fs.existsSync(file) && fs.statSync(file).size > 512 * 1024) {
      fs.writeFileSync(file, '');
    }
    fs.appendFileSync(file, line);
  } catch (e) {
    // الكتابة غير متاحة، فلا شيء نفعله
  }
}

process.on('uncaughtException', (err) => {
  log('uncaughtException', err && err.stack ? err.stack : err);
});

// =====================================================
// تسريع الرسوم: بعض أجهزة Windows 10 بتعريفات شاشة قديمة يتعطل فيها
// معالج الرسوم فتختفي النافذة ويبقى البرنامج في مدير المهام.
// إن تعطل مرة، يُحفظ ذلك ويعمل البرنامج بعدها دون تسريع الرسوم.
// ويمكن فرض ذلك يدوياً بتشغيله مع --disable-gpu
// =====================================================
function gpuFlagFile() {
  return path.join(app.getPath('userData'), 'disable-gpu');
}

const gpuDisabled = process.argv.includes('--disable-gpu') || fs.existsSync(gpuFlagFile());
if (gpuDisabled) {
  app.disableHardwareAcceleration();
}

// نسخة واحدة فقط: التشغيل مرة ثانية يُظهر النافذة المفتوحة بدل فتح نسخة بلا نافذة
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

protocol.registerSchemesAsPrivileged([
  {scheme: SCHEME, privileges: {standard: true, secure: true, supportFetchAPI: true, corsEnabled: true}}
]);

function serveAppFiles() {
  protocol.handle(SCHEME, (request) => {
    const url = new URL(request.url);
    let relative = decodeURIComponent(url.pathname);
    if (relative === '/' || relative === '') {
      relative = '/index.html';
    }
    const filePath = path.normalize(path.join(appRoot, relative));
    // منع الخروج من مجلد البرنامج (مع الفاصل، كي لا يُقبل مجلد مجاور مثل app2)
    if (filePath !== appRoot && !filePath.startsWith(appRoot + path.sep)) {
      return new Response('Not found', {status: 404});
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });
}

function isAppUrl(url) {
  return url.startsWith(`${SCHEME}://${HOST}/`);
}

function createWindow(url = `${SCHEME}://${HOST}/index.html`) {
  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    title: 'دراسات عددية في القرآن الكريم',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true
    }
  });

  // روابط "دراسة الرقم" وغيرها تفتح نافذة جديدة داخل البرنامج، والروابط الخارجية في المتصفح
  win.webContents.setWindowOpenHandler(({url: target}) => {
    if (isAppUrl(target)) {
      createWindow(target);
    } else if (/^https?:\/\//.test(target)) {
      shell.openExternal(target);
    }
    return {action: 'deny'};
  });

  win.webContents.on('will-navigate', (event, target) => {
    if (!isAppUrl(target)) {
      event.preventDefault();
    }
  });

  // تعطل صفحة البرنامج: تُعاد تحميلها بدل بقاء النافذة فارغة أو مختفية
  win.webContents.on('render-process-gone', (event, details) => {
    log('render-process-gone', details.reason, details.exitCode);
    if (details.reason !== 'clean-exit' && !win.isDestroyed()) {
      win.reload();
    }
  });

  win.webContents.on('did-fail-load', (event, code, description, failedUrl) => {
    log('did-fail-load', code, description, failedUrl);
  });

  win.on('unresponsive', () => {
    log('window unresponsive');
  });

  win.loadURL(url);
  return win;
}

// إظهار النافذة الرئيسية وإحضارها للأمام، وإعادتها إلى الشاشة إن كانت خارجها
function revealWindow(win) {
  if (win.isMinimized()) {
    win.restore();
  }
  const bounds = win.getBounds();
  const visible = screen.getAllDisplays().some(d => {
    const a = d.workArea;
    return bounds.x < a.x + a.width && bounds.x + bounds.width > a.x
      && bounds.y < a.y + a.height && bounds.y + bounds.height > a.y;
  });
  if (!visible) {
    win.center();
  }
  win.show();
  win.focus();
}

app.on('second-instance', () => {
  log('second instance started');
  const [win] = BrowserWindow.getAllWindows();
  if (win) {
    revealWindow(win);
  } else if (app.isReady()) {
    createWindow();
  }
});

// تعطل معالج الرسوم: يُحفظ ليعمل البرنامج دون تسريع الرسوم من التشغيل التالي
app.on('child-process-gone', (event, details) => {
  log('child-process-gone', details.type, details.reason, details.exitCode);
  if (details.type === 'GPU' && details.reason !== 'clean-exit' && !gpuDisabled) {
    try {
      fs.writeFileSync(gpuFlagFile(), new Date().toISOString());
    } catch (e) {
      // الكتابة غير متاحة
    }
  }
});

app.whenReady().then(() => {
  if (!gotLock) {
    return;
  }
  log('start', app.getVersion(), process.platform, os.release(), gpuDisabled ? 'gpu-off' : 'gpu-on');
  serveAppFiles();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
