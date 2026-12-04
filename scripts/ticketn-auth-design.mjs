import { mkdir, writeFile } from 'node:fs/promises';
import { screens, intentions, interests } from '../ticketn-src/auth-flow.mjs';

const output = new URL('../output/ticketn-auth/svg/', import.meta.url);
await mkdir(output, {recursive:true});
const escape = (value) => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const configurations = {
  'sign-in': {fields:['Email address','Password'], action:'Sign In', social:true, link:'New to Ticketn? Create an account'},
  'sign-up': {fields:['Full name','Email address','Password'], action:'Create Account', social:true, link:'Already have an account? Sign in'},
  'forgot-password': {fields:['Email address'], action:'Send Reset Link', link:'Back to Sign In'},
  'reset-password': {fields:['New password','Confirm new password'], action:'Reset Password', link:'Back to Sign In'},
  'verify-email': {fields:['Email address'], action:'Resend Verification Link', link:'Back to Sign In'},
  'check-email': {action:'Resend instructions', link:'Change email address · Back to Sign In'},
  onboarding: {choices:intentions, action:'Continue'},
  preferences: {choices:interests, action:'Continue', link:'Skip for now'},
  organizer: {fields:['Organizer or organization name','Country','Preferred currency'], action:'Continue', link:'Set up later'},
  invitation: {choices:['Inviting organization','Event and assigned role','Access permissions and expiry'], action:'Accept Invitation', link:'Decline Invitation'},
  'two-factor': {fields:['Authenticator code'], action:'Verify Code', link:'Cancel and sign out'},
  success: {action:'Explore Events', link:'Sign out'},
  error: {action:'Back to Sign In', link:'Request reset link'},
  'session-expired': {fields:['Email address','Password'], action:'Sign In', social:true, link:'New to Ticketn? Create an account'},
};
const theme = {
  dark: {bg:'#10060c', glow:'#9c1743', wine:'#350b1c', top:'#442332', bottom:'#180e15', stroke:'#886776', text:'#fff', muted:'#d2b9c6', cta:'#f1dce5', ctaInk:'#350b1c', link:'#f0c3d5'},
  light: {bg:'#f8f5f6', glow:'#edc2d3', wine:'#f3dfe7', top:'#fffafb', bottom:'#fff', stroke:'#ad8898', text:'#26161c', muted:'#70505e', cta:'#7a1230', ctaInk:'#fff', link:'#7a1230'},
};
const rectangle = (x,y,width,height,rx,fill,stroke='none') => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;
const text = (value,x,y,size,fill,{center=false, bold=false, end=false}={}) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${bold?700:400}"${center?' text-anchor="middle"':end?' text-anchor="end"':''}>${escape(value)}</text>`;
const mark = (x,y,scale,fill,ink) => `<g transform="translate(${x} ${y}) scale(${scale})"><path d="M0 3Q0 0 3 0H35Q38 0 38 3V10A7 7 0 0 0 38 24V31Q38 34 35 34H3Q0 34 0 31V24A7 7 0 0 0 0 10Z" fill="${fill}"/><path d="M8 9H30V14H22V26H16V14H8Z" fill="${ink}"/></g>`;
const wrap = (s,n) => s.split(' ').reduce((lines,word) => {
  const last = lines.at(-1);
  if (last && last.length + word.length + 1 <= n) lines[lines.length-1] += ' '+word;
  else lines.push(word);
  return lines;
}, []);
const defs = (c) => `<defs><radialGradient id="ambient" cx=".5" cy=".05" r=".87"><stop stop-color="${c.glow}"/><stop offset=".48" stop-color="${c.wine}"/><stop offset="1" stop-color="${c.bg}"/></radialGradient><linearGradient id="glass" x2=".6" y2="1"><stop stop-color="${c.top}"/><stop offset="1" stop-color="${c.bottom}"/></linearGradient><linearGradient id="frame" x2="1" y2="1"><stop stop-color="#e8a4bc"/><stop offset=".25" stop-color="#674052"/><stop offset=".72" stop-color="#452632"/><stop offset="1" stop-color="#b94b77"/></linearGradient></defs>`;
const placeholder = {'Email address':'you@example.com','Password':'Enter your password','Full name':'Your full name','Authenticator code':'6-digit code','Preferred currency':'Select a currency'};
const center = {center:true};
const bold = {bold:true};
const centeredBold = {center:true,bold:true};

function background(w,h,c) {
  const orbits = Array.from({length:16},(_,i) => `<ellipse cx="${w/2}" cy="-105" rx="${w*.25+i*w*.0316}" ry="${182+i*27}" fill="none" stroke="${c.link}" stroke-opacity=".04"/>`).join('');
  return `<g id="atmosphere">${rectangle(0,0,w,h,0,'url(#ambient)')}${orbits}</g>`;
}

function art(mode,w,h,light=false,only='') {
  const c=theme[light?'light':'dark'];
  const [heading, caption]=screens[mode];
  const design=configurations[mode];
  const wrapWidth=w<500?29:34;
  const headings=wrap(heading,wrapWidth), caps=wrap(caption,wrapWidth+12);
  const fields=design.fields??[];
  const choices=design.choices??[];
  const cardWidth=w<500?Math.min(w-40,420):420;
  const cardHeight=only==='card'?548:146+(headings.length-1)*32+(caps.length-1)*19+fields.length*73+choices.length*48+(mode==='sign-in'||mode==='session-expired'?36:0)+(design.social?82:0)+(design.action?58:0)+(design.link?28:0);
  const x=(w-cardWidth)/2, y=only==='card'?(h-cardHeight)/2:Math.max(74,(h-cardHeight)/2-7);
  const half=w/2, left=x+29, fieldWidth=cardWidth-58;
  let content='';
  if(only!=='card') content += background(w,h,c);
  if(only==='background') return frame(heading,w,h,defs(c)+content);
  if(only!=='card') content += `<g id="navigation">${mark(27,29,.7,c.text,c.glow)}${text('ticketn',62,51,27,c.text,bold)}${text('Back to events ↗',w-25,48,13,c.link,{end:true})}</g>`;
  content += `<g id="auth-card">${rectangle(x-5,y-5,cardWidth+10,cardHeight+10,27,'#e971a216')}${rectangle(x,y,cardWidth,cardHeight,24,'url(#glass)','url(#frame)')}<path d="M${x+25} ${y}h100" stroke="#fce3f0" stroke-width="1.5" stroke-linecap="round"/>`;
  content += mark(half-23,y+23,1.2,'#9c1743','#fff');
  let row=y+99;
  for(const headingLine of headings) {content += text(headingLine,half,row,31,c.text,centeredBold);row+=32;}
  row-=8;
  for(const cap of caps) {content += text(cap,half,row,14,c.muted,center);row+=19;}
  row+=7;
  content += '<g id="form-controls">';
  for(const label of fields) {
    content += text(label,left,row,13,c.text);
    content += rectangle(left,row+8,fieldWidth,46,10,'none',c.stroke);
    content += text(placeholder[label]??(label.includes('password')?'Enter your password':''),left+37,row+37,14,c.muted);
    content += `<rect x="${left+13}" y="${row+25}" width="13" height="10" rx="2" fill="none" stroke="${c.muted}"/>`;
    if(label==='Email address') content += `<path d="M${left+13} ${row+26}l6.5 4.5 6.5 -4.5" stroke="${c.muted}" fill="none"/>`;
    row+=73;
  }
  for(const label of choices) {
    content += rectangle(left,row-15,fieldWidth,41,9,'none',c.stroke);
    content += rectangle(left+11,row-1,12,12,3,'none',c.stroke);
    content += text(label,left+33,row+10,14,c.text);
    row+=48;
  }
  if(mode==='sign-in'||mode==='session-expired') {
    content += rectangle(left,row-12,13,13,3,'none',c.stroke);
    content += text('Remember me',left+21,row,12,c.muted);
    content += text('Forgot password?',left+fieldWidth,row,12,c.link,{end:true});row+=34;
  }
  if(design.action) {
    content += rectangle(left,row-13,fieldWidth,47,10,c.cta);
    content += text(design.action+'  →',half,row+16,14,c.ctaInk,centeredBold);row+=53;
  }
  if(design.social) {
    content += `<path d="M${left} ${row}h${fieldWidth/2-22}m44 0h${fieldWidth/2-22}" stroke="${c.stroke}" opacity=".65"/>`;
    content += text('or',half,row+4,12,c.muted,center);
    content += rectangle(left,row+13,fieldWidth,44,9,'none',c.stroke);
    content += text('Continue with Google',half,row+40,14,c.text,center);
    content += `<g transform="translate(${half-85} ${row+26}) scale(.36)"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4.1 6v5.1h6.6c3.9-3.6 6.1-8.8 6.1-14.8Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-5l-6.6-5.1c-1.8 1.2-4.2 2-6.9 2-5.3 0-9.8-3.6-11.4-8.5H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.4a12 12 0 0 1 0-6.8v-5.3H5.8a20 20 0 0 0 0 17.4l6.8-5.3Z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.9 3.1l5.8-5.8A19.3 19.3 0 0 0 24 4 20 20 0 0 0 5.8 15.3l6.8 5.3c1.6-4.9 6.1-8.5 11.4-8.5Z"/></g>`;
    row+=71;
  }
  if(design.link) content += text(design.link,half,row,13,c.link,center);
  content+='</g></g>';
  if(only!=='card') content += `<g id="footer">${text('LIFE HAPPENS LIVE.',half,h-47,13,c.link,centeredBold)}${text('Privacy Policy   ·   Terms of Service   ·   Help Centre',half,h-25,11,c.muted,center)}</g>`;
  return frame(heading,w,h,defs(c)+content);
}

function frame(title,w,h,body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Arial, sans-serif" role="img" aria-labelledby="title"><title id="title">${escape('Ticketn · '+title)}</title>${body}</svg>\n`;
}

const assets = [
  ...Object.keys(configurations).map(mode => [mode+'-desktop',mode,1440,900]),
  ['sign-in-mobile','sign-in',390,844], ['sign-up-mobile','sign-up',390,844],
  ['sign-in-light','sign-in',1440,900,true], ['sign-in-dark','sign-in',1440,900],
  ['authentication-card','sign-in',440,600,false,'card'],
  ['burgundy-background','sign-in',1920,1080,false,'background'],
  ['light-background','sign-in',1920,1080,true,'background'],
];
for (const [filename,...args] of assets) await writeFile(new URL(filename+'.svg',output),art(...args));
