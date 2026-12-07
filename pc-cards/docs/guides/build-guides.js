/**
 * Prints the Setup Guide and Administrator Guide to PDF, in the style of the volunteer roster's guides.
 *   node docs/guides/build-guides.js [branch]
 * Needs Playwright with Chromium, and the Nunito and Lato fonts installed (headers and footers can't
 * load web fonts). File links in the Setup Guide point at the given branch (default: main).
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const branch = process.argv[2] || 'main';
const RAW = `https://raw.githubusercontent.com/dcc-1981/dcc-1981.github.io/${branch}/pc-cards`;
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, '..', '..', 'tests', 'fixtures', 'pc-logo.png')).toString('base64');

const GUIDES = [
  { src: 'setup-guide.html', out: 'PC Group Cards - Setup Guide.pdf', label: 'GROUP CARDS · SETUP GUIDE' },
  { src: 'admin-guide.html', out: 'PC Group Cards - Administrator Guide.pdf', label: 'GROUP CARDS · ADMINISTRATOR GUIDE' },
];

const header = label => `<div style="width:100%;margin:0 15mm;padding-top:9mm;display:flex;align-items:flex-end;justify-content:space-between;border-bottom:1.6px solid #3CADD4;padding-bottom:2.2mm;-webkit-print-color-adjust:exact;">
  <img src="${logo}" style="height:15mm;width:auto;display:block;">
  <span style="font-family:Nunito;font-weight:800;font-size:7.6pt;letter-spacing:1.6pt;color:#2E5AAC;">${label}</span></div>`;
const footer = `<div style="width:100%;margin:0 15mm;border-top:.6px solid #DDE6F5;padding-top:2.2mm;display:flex;justify-content:space-between;font-family:Lato;font-size:7.4pt;color:#5A6A8A;">
  <span><b style="font-family:Nunito;color:#1E3D7A;">Wembley PS P&amp;C</b> · hello@wembleypc.org.au · Join the P&amp;C for $1 via Qkr!</span>
  <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const g of GUIDES) {
    const html = fs.readFileSync(path.join(DIR, g.src), 'utf8').replace(/RAW\//g, RAW + '/');
    const tmp = path.join(DIR, '.build-' + g.src);
    fs.writeFileSync(tmp, html);
    await page.goto('file://' + tmp, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
      path: path.join(DIR, g.out), format: 'A4', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: header(g.label), footerTemplate: footer,
    });
    fs.unlinkSync(tmp);
    console.log('Wrote', g.out);
  }
  await browser.close();
})();
