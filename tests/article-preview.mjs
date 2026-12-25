import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

// Exercise the real Astro routes with disposable content in a separate project.
export function preview() {
  const temp = mkdtempSync('article-test-');
  try {
    for (const source of ['src','public','package.json']) cpSync(source,join(temp,source),{recursive:true});
    const folder = join(temp,'src/articles');
    rmSync(folder,{recursive:true,force:true});
    mkdirSync(folder);
    mkdirSync(join(temp,'public/articles-media'),{recursive:true});
    cpSync('public/preview-card.png',join(temp,'public/articles-media/test.png'));
    const image = {src:'/articles-media/test.png',alt:'Проверка обложки',width:1200,height:630};
    for (let i=1;i<=7;i++) {
      const item = {
        slug:'sample-'+i,title:'Проверка шаблона '+i,subtitle:'Вводный абзац '+i,category:'ЕГЭ',author:'Тестовый автор',
        publishedAt:'2026-01-0'+i,updatedAt:'2026-02-12',image:i===7 ? image : undefined,
        sources:[{href:'https://www.gosuslugi.ru/vuzonline',name:'Госуслуги'}],
      };
      const {slug,...meta}=item;
      const front=Object.entries(meta).filter(([,v])=>v!==undefined).map(([k,v])=>k+': '+JSON.stringify(v)).join('\n');
      writeFileSync(join(folder,slug+'.md'),[
        '---',front,'---','','## Документы','','Текст','','- Первый пункт','- Второй пункт',
        '','## Выбор вуза','','Сравнение','','![Проверка](/articles-media/test.png)','',
      ].join('\n'));
    }
    execFileSync(process.execPath,['node_modules/astro/bin/astro.mjs','build','--root',temp],{stdio:['ignore','ignore','inherit'],env:{...process.env,PUBLIC_SITE_URL:'https://edu-traektoria.online',PUBLIC_METRIKA_ENABLED:'true'}});
    const dist = join(temp,'dist');
    execFileSync(process.platform === 'win32' ? 'python' : 'python3',['tests/seo.py',dist],{stdio:'inherit'});
    const sitemap=readFileSync(join(dist,'sitemap.xml'),'utf8');
    assert.match(sitemap,/articles\/sample-7\/<\/loc><lastmod>2026-02-12/);
    assert.ok(sitemap.includes('/articles/page/2/'));
    return {dist, dispose:()=>rmSync(temp,{recursive:true,force:true})};
  } catch(error) {
    rmSync(temp,{recursive:true,force:true});
    throw error;
  }
}
