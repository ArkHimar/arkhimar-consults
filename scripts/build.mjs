import {cp,mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {renderSeo} from '../seo/render.mjs';
import {preparePortfolio} from './portfolio.mjs';

const output='dist';
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
for(const entry of ['index.html','404.html','styles.css','app.js','analytics.js','success-toast.js','robots.txt','sitemap.xml','llms.txt','site.webmanifest','favicon.svg','favicon-32.png','apple-touch-icon.png','assets','lib','resources','start-a-project','carcare','portfolio','project-management','pm','share','ticketn'])await cp(entry,`${output}/${entry}`,{recursive:true});
// Ship only the Architecture runtime, not its TypeScript sources or compiler configuration.
await cp('architecture',`${output}/architecture`,{recursive:true,filter:source=>!/\.(?:[cm]?ts|tsx)$/.test(source)&&!source.endsWith('tsconfig.json')});
await mkdir(`${output}/architecture/assets/fonts`,{recursive:true});
for(const name of ['DejaVuSans.ttf','DejaVuSans-Bold.ttf','DejaVuSerif.ttf'])await cp(`node_modules/dejavu-fonts-ttf/ttf/${name}`,`${output}/architecture/assets/fonts/${name}`);
await cp('node_modules/dejavu-fonts-ttf/LICENSE',`${output}/architecture/assets/fonts/LICENSE-DejaVu.txt`);
await cp('carcare/customer',`${output}/carcare/feedback`,{recursive:true});
await cp('carcare/staff',`${output}/carcare/complete`,{recursive:true});
const seoIndexable=process.env.SEO_INDEXABLE==='true'&&process.env.VERCEL_ENV==='production';
await preparePortfolio(output,{indexable:seoIndexable});
await cp('ticketn-lab/dashboard',`${output}/ticketn/dashboard`,{recursive:true, filter: source => !source.endsWith('.js')});

const publicConfig={supabaseUrl:process.env.PUBLIC_SUPABASE_URL||'',supabaseAnonKey:process.env.PUBLIC_SUPABASE_ANON_KEY||'',architectureCloudEnabled:process.env.ARCHITECTURE_CLOUD_ENABLED==='true',googleAnalyticsId:process.env.PUBLIC_GOOGLE_ANALYTICS_ID||'',paymentsEnabled:Boolean(process.env.PAYSTACK_SECRET_KEY)};
await writeFile(`${output}/runtime-config.js`,`globalThis.__ARKHIMAR_CONFIG__=${JSON.stringify(publicConfig)};\n`);
await build({entryPoints:['auth-nav.js'],outfile:`${output}/auth-nav.js`,bundle:true,format:'esm',target:['es2022'],minify:true,sourcemap:false,legalComments:'none'});
await build({entryPoints:['pm/pm.js','pm/auth.js'],outdir:`${output}/pm`,entryNames:'[name]',bundle:true,format:'esm',target:['es2022'],minify:true,sourcemap:false,legalComments:'none'});
await build({entryPoints:['carcare/admin/admin.js'],outfile:`${output}/carcare/admin/admin.js`,bundle:true,format:'esm',target:['es2022'],minify:true,sourcemap:false,legalComments:'none'});
await build({entryPoints:['architecture/app.ts'],outfile:`${output}/architecture/app.js`,bundle:true,format:'esm',target:['es2022'],minify:true,sourcemap:false,legalComments:'none'});
await build({entryPoints:['portfolio/projects.js'],outfile:`${output}/portfolio/projects.js`,bundle:true,format:'esm',target:['es2022'],minify:true,sourcemap:false,legalComments:'none'});
await build({entryPoints:['portfolio/admin.js'],outfile:`${output}/portfolio/admin.js`,bundle:true,format:'esm',target:['es2022'],minify:true,sourcemap:false,legalComments:'none'});
await build({
  entryPoints:['ticketn-src/discovery.tsx'],
  outfile:`${output}/ticketn/louis-discovery.js`,
  bundle:true,
  format:'iife',
  target:['es2022'],
  minify:true,
  legalComments:'eof'
});
const customTicketnUrl = process.env.PUBLIC_TICKETN_SUPABASE_URL?.trim();
const customTicketnKey = process.env.PUBLIC_TICKETN_SUPABASE_ANON_KEY?.trim();
if (Boolean(customTicketnUrl) !== Boolean(customTicketnKey)) {
  throw new Error('Set both Ticketn Supabase overrides or leave both unset.');
}
const useArkHimarAuth = process.env.VERCEL_ENV === 'production';
const ticketnUrl = customTicketnUrl || (useArkHimarAuth ? publicConfig.supabaseUrl.trim() : '');
const ticketnKey = customTicketnKey || (useArkHimarAuth ? publicConfig.supabaseAnonKey.trim() : '');
if (ticketnUrl && !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(ticketnUrl)) {
  throw new Error('Ticketn requires an https://<project>.supabase.co URL.');
}
if (ticketnKey && !ticketnKey.startsWith('sb_publishable_')) {
  let role;
  try { role = JSON.parse(Buffer.from(ticketnKey.split('.')[1], 'base64url')).role; } catch {}
  if (role !== 'anon') throw new Error('Only a Ticketn publishable or anon key can enter the browser build.');
}
const publicLink = (value) => value && /^https:\/\/[^\s]+$/.test(value) ? value : '';
await writeFile(`${output}/ticketn/sign-in/config.js`, `globalThis.__TICKETN_AUTH__ = ${JSON.stringify({
  url: ticketnUrl,
  key: ticketnKey,
  google: process.env.PUBLIC_TICKETN_GOOGLE_ENABLED === 'true',
  privacy: publicLink(process.env.PUBLIC_TICKETN_PRIVACY_URL),
  terms: publicLink(process.env.PUBLIC_TICKETN_TERMS_URL),
  help: publicLink(process.env.PUBLIC_TICKETN_HELP_URL),
})};\n`);
await build({
  entryPoints: ['ticketn-src/auth.tsx'], outfile: `${output}/ticketn/sign-in/auth.js`,
  bundle: true, format: 'iife', target: ['es2022'], minify: true, legalComments: 'eof',
});
await build({
  entryPoints: ['ticketn-src/market.tsx'], outfile: `${output}/ticketn/events/market.js`,
  bundle: true, format: 'iife', target: ['es2022'], minify: true,
});
await build({
  entryPoints: ['ticketn-lab/dashboard/dashboard.js'], outfile: `${output}/ticketn/dashboard/dashboard.js`,
  bundle: true, format: 'esm', target: ['es2022'], minify: true,
  define: { __TICKETN_LIVE_DASHBOARD__: String(useArkHimarAuth) },
});
await renderSeo(output,{indexable:seoIndexable,verification:seoIndexable?(process.env.GOOGLE_SITE_VERIFICATION||''):''});
async function installSuccessToasts(directory){
  if(directory===`${output}/portfolio/admin` || directory===`${output}/ticketn/sign-in` || directory===`${output}/ticketn/events` || directory===`${output}/ticketn/dashboard`)return;
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const path=`${directory}/${entry.name}`;
    if(entry.isDirectory())await installSuccessToasts(path);
    else if(entry.name.endsWith('.html')){
      const html=await readFile(path,'utf8');
      const architectureApp=path.startsWith(`${output}/architecture`);
      let next=html;if(next.includes('/portfolio/'))next=next.replaceAll('emavericks22@gmail.com','projects@arkhimar.com');if(next.includes('/portfolio/')&&!next.includes('/runtime-config.js'))next=next.replace('</body>','<script src="/runtime-config.js"></script></body>');if(!next.includes('/analytics.js'))next=next.replace('</body>','<script src="/analytics.js"></script></body>');if(!architectureApp&&!next.includes('/portfolio/')&&!next.includes('/success-toast.js'))next=next.replace('</body>','<script src="/success-toast.js"></script></body>');if(next!==html)await writeFile(path,next);
    }
  }
}
await installSuccessToasts(output);
// Preserve the currently published Portfolio output while the Architecture release is added.
await rm(`${output}/portfolio/architecture/design-development-drawings`,{recursive:true,force:true});
await cp('portfolio-live',`${output}/portfolio`,{recursive:true,force:true});
console.log(`Static build created in ${output}/ (Architecture cloud ${publicConfig.architectureCloudEnabled?'enabled':'disabled; browser-local mode'}; shared auth ${publicConfig.supabaseUrl?'configured':'not configured'}; ${seoIndexable?'production indexing enabled':'preview indexing disabled'}).`);
