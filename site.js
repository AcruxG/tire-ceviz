if (document.getElementById('form')) {
  // WhatsApp numarası: ülke koduyla, boşluksuz ve artısız yaz. Örnek biçim: 905XXXXXXXXX
  const NUMARA = '';
  // Kilo fiyatı, TL. 123 yer tutucudur; index.html'deki 123, 246, 615 ve 1.230 ile birlikte değiştir.
  const FIYAT = 123, ISARET = '*';

  const $ = id => document.getElementById(id);
  const kg = $('kg'), yer = $('yer'), mesaj = $('mesaj'), gonder = $('gonder');
  const sinirla = n => Math.min(999, Math.max(1, Math.round(n) || 1));

  const tl = n => n.toLocaleString('tr-TR') + ' TL' + ISARET;
  const hazir = [...document.querySelectorAll('[data-kg]')];

  const yaz = () => {
    const n = sinirla(+kg.value);
    hazir.forEach(b => b.setAttribute('aria-pressed', +b.dataset.kg === n));
    $('hesap').textContent = `${n} kg × ${tl(FIYAT)}`;
    $('tutar').textContent = tl(n * FIYAT);
    const nereye = yer.value.trim();
    const metin = `Merhaba, ${n} kg ceviz almak istiyorum.` +
      (nereye ? ` Teslimat yeri: ${nereye}.` : '') +
      ' Kargo dahil toplam tutarı ve teslimat süresini öğrenebilir miyim?';
    mesaj.textContent = metin;
    gonder.href = `https://wa.me/${NUMARA}?text=${encodeURIComponent(metin)}`;
  };

  document.querySelectorAll('[data-d]').forEach(b =>
    b.addEventListener('click', () => { kg.value = sinirla(+kg.value + +b.dataset.d); yaz(); }));
  hazir.forEach(b => b.addEventListener('click', () => { kg.value = b.dataset.kg; yaz(); }));
  kg.addEventListener('input', yaz);
  kg.addEventListener('change', () => { kg.value = sinirla(+kg.value); yaz(); });
  yer.addEventListener('input', yaz);
  $('form').addEventListener('submit', e => e.preventDefault());
  $('taslak').hidden = NUMARA !== '';
  yaz();
}

// Hareketler. Sayfa bunlar olmadan da eksiksiz okunur; "hareketi azalt" açıksa çalışmazlar.
{
  const $ = id => document.getElementById(id);
  const hepsi = (s, k = document) => [...k.querySelectorAll(s)];
  const sakin = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // Menü
  const menuac = $('menuac'), menu = $('menu');
  menuac.addEventListener('click', () => menu.showModal());
  $('menukapat').addEventListener('click', () => menu.close());
  hepsi('a', menu).forEach(a => a.addEventListener('click', () => menu.close()));

  // Kaydırmaya bağlı hareketler
  const ilk = $('ilk'), kayan = hepsi('[data-kay]'), icten = hepsi('[data-ic]');
  let bekliyor = false;
  const ciz = () => {
    bekliyor = false;
    const h = innerHeight;
    if (ilk) ilk.style.setProperty('--i', Math.min(1, Math.max(0, ilk.getBoundingClientRect().top / (h * .66))).toFixed(3));
    if (sakin) return;
    const orta = e => { const r = e.parentElement.getBoundingClientRect(); return Math.max(-1, Math.min(1, (r.top + r.height / 2 - h / 2) / h)); };
    kayan.forEach(e => { const o = orta(e); e.style.transform = `translateY(${(o * e.dataset.kay * -h).toFixed(1)}px) rotate(${(o * e.dataset.don).toFixed(2)}deg)`; });
    icten.forEach(e => { e.style.transform = `translateY(${(orta(e) * -8).toFixed(2)}%)`; });
  };
  const iste = () => { if (!bekliyor) { bekliyor = true; requestAnimationFrame(ciz); } };
  addEventListener('scroll', iste, { passive: true });
  addEventListener('resize', iste);
  ciz();

  if (!sakin) {
    // Başlıkları göründüğü anda satırlara böl, satırları alttan çıkar, sonra eski hâline getir
    const ac = b => {
      const asil = b.textContent, satirlar = [];
      let ust = null;
      b.innerHTML = '';
      asil.split(' ').forEach(s => { const e = document.createElement('span'); e.style.display = 'inline-block'; e.textContent = s; b.append(e, ' '); });
      [...b.children].forEach(e => { if (ust === null || Math.abs(e.offsetTop - ust) > 4) { satirlar.push([]); ust = e.offsetTop; } satirlar.at(-1).push(e.textContent); });
      b.innerHTML = '';
      let son;
      satirlar.forEach((s, i) => {
        const d = document.createElement('span'), c = document.createElement('span');
        d.className = 'sat'; c.textContent = s.join(' ') + ' '; d.append(c); b.append(d);
        son = c.animate([{ transform: 'translateY(115%) rotate(3deg)' }, { transform: 'none' }], { duration: 950, delay: 180 + i * 110, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'backwards' });
      });
      son.finished.then(() => { b.textContent = asil; }).catch(() => {});
    };
    const goz = new IntersectionObserver(l => l.forEach(g => {
      if (!g.isIntersecting) return;
      goz.unobserve(g.target);
      if (g.target.matches('[data-satir]')) ac(g.target);
      else g.target.classList.add('cevir');
    }));
    // Dağ sırtları, çizim ekranın içine girince sırayla yükselir
    const dag = document.querySelector('.manzara');
    if (dag) {
      dag.classList.add('bekle');
      new IntersectionObserver((l, o) => {
        if (!l.some(g => g.isIntersecting)) return;
        o.disconnect(); dag.classList.add('yuksel'); dag.classList.remove('bekle');
      }, { rootMargin: '0px 0px -30% 0px' }).observe(dag);
    }
    document.fonts.ready.then(() => hepsi('[data-satir],.sayilar b').forEach(e => goz.observe(e)));
  }
}
