/*
 * EduMS — markaz saytiga qo'yiladigan lid formasi.
 *
 *   <script src="https://<backend>/api/public/lead-form.js" data-key="<kalit>" async></script>
 *
 * Forma skript turgan joyga (yoki data-target elementiga) chiziladi.
 * Atributlar:
 *   data-key     majburiy — markaz sozlamalaridagi kalit
 *   data-lang    uz | uz-cyrl | ru | en (standart uz)
 *   data-color   tugma rangi, hex (standart #3758f9)
 *   data-title   sarlavha; bo'sh qator — sarlavhasiz
 *   data-course  kurs id — tanlov ko'rsatilmaydi, lid shu kursga yoziladi
 *   data-source  lid manbasi (standart website)
 *   data-target  CSS selektor — forma shu elementga chiziladi
 *
 * Yuborilgach document'da `edums:lead` hodisasi chiqadi (reklama pikseli uchun).
 * Sahifa manzilidagi utm_source, utm_medium, utm_campaign lid izohiga yoziladi.
 *
 * Kutubxonasiz, Shadow DOM ichida — saytning stillari formaga, formaniki
 * saytga ta'sir qilmaydi.
 */
(function () {
  'use strict';

  var TEXTS = {
    uz: {
      title: 'Kursga yoziling',
      name: 'Ismingiz',
      phone: 'Telefon raqamingiz',
      course: 'Qaysi kurs qiziqtiradi?',
      anyCourse: 'Hali bilmayman',
      submit: 'Yuborish',
      sending: 'Yuborilmoqda…',
      success: "Rahmat! Arizangiz qabul qilindi — tez orada siz bilan bog'lanamiz.",
      invalid: "Ism va telefon raqamini to'g'ri kiriting.",
      tooMany: "Juda ko'p urinish. Birozdan keyin qayta yuboring.",
      failed: "Yuborib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.",
    },
    'uz-cyrl': {
      title: 'Курсга ёзилинг',
      name: 'Исмингиз',
      phone: 'Телефон рақамингиз',
      course: 'Қайси курс қизиқтиради?',
      anyCourse: 'Ҳали билмайман',
      submit: 'Юбориш',
      sending: 'Юборилмоқда…',
      success: 'Раҳмат! Аризангиз қабул қилинди — тез орада сиз билан боғланамиз.',
      invalid: 'Исм ва телефон рақамини тўғри киритинг.',
      tooMany: 'Жуда кўп уриниш. Бироздан кейин қайта юборинг.',
      failed: 'Юбориб бўлмади. Интернетни текшириб, қайта уриниб кўринг.',
    },
    ru: {
      title: 'Запишитесь на курс',
      name: 'Ваше имя',
      phone: 'Номер телефона',
      course: 'Какой курс вас интересует?',
      anyCourse: 'Пока не знаю',
      submit: 'Отправить',
      sending: 'Отправка…',
      success: 'Спасибо! Заявка принята — скоро мы с вами свяжемся.',
      invalid: 'Введите имя и корректный номер телефона.',
      tooMany: 'Слишком много попыток. Попробуйте чуть позже.',
      failed: 'Не удалось отправить. Проверьте интернет и попробуйте ещё раз.',
    },
    en: {
      title: 'Sign up for a course',
      name: 'Your name',
      phone: 'Phone number',
      course: 'Which course are you interested in?',
      anyCourse: 'Not sure yet',
      submit: 'Send',
      sending: 'Sending…',
      success: 'Thank you! Your request has been received — we will contact you soon.',
      invalid: 'Enter your name and a valid phone number.',
      tooMany: 'Too many attempts. Please try again a little later.',
      failed: 'Could not send. Check your connection and try again.',
    },
  };

  var STYLE = [
    ':host{display:block;max-width:420px;color:#1f2937;font-family:inherit}',
    '*{box-sizing:border-box}',
    '.box{display:flex;flex-direction:column;gap:14px;padding:20px;border:1px solid #e5e7eb;border-radius:12px;background:#fff}',
    '.title{margin:0;font-size:18px;font-weight:600;line-height:1.3}',
    '.field{display:flex;flex-direction:column;gap:6px;font-size:14px}',
    '.label{font-weight:500}',
    'input,select{width:100%;height:42px;padding:0 12px;border:1px solid #d1d5db;border-radius:8px;background:#fff;color:inherit;font:inherit;font-size:15px}',
    'input:focus,select:focus{outline:2px solid var(--edums-color);outline-offset:-1px}',
    '.phone{display:flex;align-items:center;border:1px solid #d1d5db;border-radius:8px;background:#fff}',
    '.phone:focus-within{outline:2px solid var(--edums-color);outline-offset:-1px}',
    '.phone input{border:0;outline:none;padding-left:6px}',
    '.prefix{padding-left:12px;color:#6b7280;font-size:15px}',
    'button{height:44px;border:0;border-radius:8px;background:var(--edums-color);color:#fff;font:inherit;font-size:15px;font-weight:600;cursor:pointer}',
    'button:disabled{opacity:.6;cursor:default}',
    '.error{margin:0;color:#dc2626;font-size:13px}',
    '.hp{position:absolute;left:-10000px;width:1px;height:1px;opacity:0}',
    '[hidden]{display:none!important}',
  ].join('');

  var script = document.currentScript;
  if (!script) return;

  var key = script.getAttribute('data-key') || '';
  var api = script.src.replace(/\/public\/lead-form\.js(?:[?#].*)?$/, '');
  var lang = script.getAttribute('data-lang');
  var t = TEXTS[lang] || TEXTS.uz;
  var color = script.getAttribute('data-color');
  var title = script.getAttribute('data-title');
  var fixedCourse = script.getAttribute('data-course') || '';
  var source = script.getAttribute('data-source') || 'website';
  var target = script.getAttribute('data-target');

  function warn(message) {
    if (window.console) console.warn('[EduMS lead form] ' + message);
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (name) {
      if (name === 'text') node.textContent = attrs[name];
      else node.setAttribute(name, attrs[name]);
    });
    (children || []).forEach(function (child) {
      if (child) node.appendChild(child);
    });
    return node;
  }

  /** 9 digits after +998, shown as 90 123 45 67. */
  function phoneDigits(value) {
    var digits = value.replace(/\D/g, '');
    if (digits.length > 9 && digits.indexOf('998') === 0) digits = digits.slice(3);
    return digits.slice(0, 9);
  }

  function formatPhone(digits) {
    return [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)]
      .filter(Boolean)
      .join(' ');
  }

  function render(host, config) {
    var root = host.attachShadow({ mode: 'open' });
    host.style.setProperty(
      '--edums-color',
      /^#[0-9a-f]{3,8}$/i.test(color || '') ? color : '#3758f9',
    );

    var nameInput = el('input', { name: 'first_name', autocomplete: 'name', maxlength: '100' });
    var phoneInput = el('input', {
      name: 'phone',
      type: 'tel',
      inputmode: 'numeric',
      autocomplete: 'tel-national',
      placeholder: '90 123 45 67',
    });
    phoneInput.addEventListener('input', function () {
      phoneInput.value = formatPhone(phoneDigits(phoneInput.value));
    });

    var courseSelect = null;
    if (!fixedCourse && config.courses.length) {
      courseSelect = el('select', { name: 'course_id' }, [
        el('option', { value: '', text: t.anyCourse }),
      ]);
      config.courses.forEach(function (course) {
        courseSelect.appendChild(el('option', { value: course.id, text: course.name }));
      });
    }

    var honeypot = el('input', {
      class: 'hp',
      name: 'website',
      tabindex: '-1',
      autocomplete: 'off',
      'aria-hidden': 'true',
    });
    var error = el('p', { class: 'error', role: 'alert', hidden: '' });
    var button = el('button', { type: 'submit', text: t.submit });
    var done = el('div', { class: 'box', role: 'status', text: t.success, hidden: '' });

    var form = el('form', { class: 'box', novalidate: '' }, [
      title === '' ? null : el('h3', { class: 'title', text: title || t.title }),
      el('label', { class: 'field' }, [el('span', { class: 'label', text: t.name }), nameInput]),
      el('label', { class: 'field' }, [
        el('span', { class: 'label', text: t.phone }),
        el('div', { class: 'phone' }, [el('span', { class: 'prefix', text: '+998' }), phoneInput]),
      ]),
      courseSelect &&
        el('label', { class: 'field' }, [
          el('span', { class: 'label', text: t.course }),
          courseSelect,
        ]),
      honeypot,
      error,
      button,
    ]);

    function fail(message) {
      error.textContent = message;
      error.hidden = false;
      button.disabled = false;
      button.textContent = t.submit;
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var name = nameInput.value.trim();
      var digits = phoneDigits(phoneInput.value);
      if (!name || digits.length !== 9) return fail(t.invalid);

      var course_id = fixedCourse || (courseSelect ? courseSelect.value : '');
      var payload = {
        first_name: name,
        phone_number: '+998' + digits,
        source: source,
        website: honeypot.value,
      };
      if (course_id) payload.course_id = course_id;

      var params = new URLSearchParams(window.location.search);
      ['utm_source', 'utm_medium', 'utm_campaign'].forEach(function (field) {
        if (params.get(field)) payload[field] = params.get(field);
      });

      error.hidden = true;
      button.disabled = true;
      button.textContent = t.sending;

      fetch(api + '/public/lead-forms/' + encodeURIComponent(key) + '/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(function (response) {
          if (response.ok) {
            form.hidden = true;
            done.hidden = false;
            document.dispatchEvent(
              new CustomEvent('edums:lead', { detail: { course_id: course_id || null } }),
            );
          } else if (response.status === 429) {
            fail(t.tooMany);
          } else if (response.status === 400) {
            fail(t.invalid);
          } else {
            fail(t.failed);
          }
        })
        .catch(function () {
          fail(t.failed);
        });
    });

    root.appendChild(el('style', { text: STYLE }));
    root.appendChild(form);
    root.appendChild(done);
  }

  function mount() {
    // Always our own <div>: not every element can take a shadow root.
    var host = document.createElement('div');
    if (target) {
      var container = document.querySelector(target);
      if (!container) return warn('data-target "' + target + '" topilmadi');
      container.appendChild(host);
    } else {
      script.parentNode.insertBefore(host, script.nextSibling);
    }

    fetch(api + '/public/lead-forms/' + encodeURIComponent(key))
      .then(function (response) {
        if (!response.ok) throw new Error('forma topilmadi (HTTP ' + response.status + ')');
        return response.json();
      })
      .then(function (body) {
        render(host, body.data);
      })
      .catch(function (err) {
        // Visitors see nothing rather than a form that cannot send.
        warn(err.message + ' — data-key ni tekshiring');
      });
  }

  if (!key) return warn('data-key berilmagan');

  if (target && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
