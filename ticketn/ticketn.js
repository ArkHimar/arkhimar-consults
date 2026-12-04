const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');

const closingTicket = document.querySelector('[data-closing-ticket]');
const resetClosingTilt = () => {
  closingTicket?.style.removeProperty('--ticket-x');
  closingTicket?.style.removeProperty('--ticket-y');
};
closingTicket?.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
  const {left, top, width, height} = closingTicket.getBoundingClientRect();
  closingTicket.style.setProperty('--ticket-x', `${(0.5 - (event.clientY - top) / height) * 18}deg`);
  closingTicket.style.setProperty('--ticket-y', `${((event.clientX - left) / width - 0.5) * 22}deg`);
});
closingTicket?.addEventListener('pointerleave', resetClosingTilt);
closingTicket?.addEventListener('pointercancel', resetClosingTilt);
reducedMotion.addEventListener('change', resetClosingTilt);

const header=document.querySelector('[data-header]');
const updateHeader=()=>header?.classList.toggle('scrolled',scrollY>36);
addEventListener('scroll',updateHeader,{passive:true});updateHeader();

const menu=document.querySelector('[data-menu]');
const nav=document.querySelector('#ticketn-nav');
const menuLabel=menu?.querySelector('.sr-only');
const closeMenu=()=>{nav?.classList.remove('open');menu?.setAttribute('aria-expanded','false');if(menuLabel)menuLabel.textContent='Open navigation';document.body.classList.remove('menu-open')};
menu?.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')==='true';menu.setAttribute('aria-expanded',String(!open));if(menuLabel)menuLabel.textContent=open?'Open navigation':'Close navigation';nav?.classList.toggle('open',!open);document.body.classList.toggle('menu-open',!open)});
nav?.querySelectorAll('a,button').forEach(item=>item.addEventListener('click',closeMenu));

const dialog=document.querySelector('[data-access-dialog]');
document.querySelectorAll('[data-open-access]').forEach(button=>button.addEventListener('click',()=>dialog?.showModal()));
document.querySelectorAll('[data-close-access]').forEach(button=>button.addEventListener('click',()=>dialog?.close()));
dialog?.addEventListener('click',event=>{const box=dialog.getBoundingClientRect();if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close()});
