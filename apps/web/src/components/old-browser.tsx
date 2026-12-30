import { createTranslator, type Locale } from '@onyx/core';

/**
 * Phones with a browser from before 2023 show ONYX without most of its design, and its
 * buttons may stay dead. Plain, old-style script on purpose: it has to run exactly there.
 */
export function OldBrowserNotice({ locale }: { locale: Locale }) {
  const { t } = createTranslator(locale);
  const text = JSON.stringify([t('install.oldBrowser.title'), t('install.oldBrowser.body'), t('common.close')]).replace(/</g, '\\u003c');
  const script = `(function(){try{if(window.CSS&&CSS.supports&&CSS.supports('color','color-mix(in srgb,red,red)'))return;}catch(e){}
window.addEventListener('load',function(){var x=${text},d=document.createElement('div'),b=document.createElement('strong'),p=document.createElement('div');
d.setAttribute('role','alert');d.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99999;padding:14px 16px;background:#16201c;color:#fff;font:16px/1.4 sans-serif';
b.appendChild(document.createTextNode(x[0]));p.appendChild(document.createTextNode(x[1]));var c=document.createElement('button');c.setAttribute('aria-label',x[2]);c.style.cssText='float:right;width:44px;height:44px;margin:-6px -8px 0 8px;border:0;background:none;color:#fff;font-size:26px';c.appendChild(document.createTextNode('\\u00d7'));c.onclick=function(){d.parentNode.removeChild(d);};d.appendChild(c);d.appendChild(b);d.appendChild(p);document.documentElement.appendChild(d);});})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
