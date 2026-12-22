// Renders the README art: playwright-cli -s=<session> run-code --filename=docs/assets/src/render.js
async page => {
  const b = page.context().browser();
  const dir = '/home/dreams/Projects/cram/docs/assets/';
  const jobs = [['hero.html', 'hero-v2.png', ''], ['how.html', 'how-it-works-dark-v2.png', '#dark'], ['how.html', 'how-it-works-light-v2.png', '#light'],
    ...['windows', 'windows-phone', 'linux', 'macos'].map((os) => ['download.html', `download-${os}.png`, `#${os}`]),
    ['windows-asks.html', 'windows-asks.png', ''], ['windows-asks.html', 'windows-asks-phone.png', '#phone']];
  const done = [];
  for (const [src, out, hash] of jobs) {
    const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
    try {
      const p = await ctx.newPage();
      await p.goto('file://' + dir + 'src/' + src + hash);
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
      await p.locator('#stage').screenshot({ path: dir + out, omitBackground: true });
      done.push(out);
    } catch (e) { done.push('skip ' + out); }
    await ctx.close();
  }
  return done.join(' ');
}
