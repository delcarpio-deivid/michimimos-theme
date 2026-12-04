/**
 * Michimimos theme — F4 shell + F6 PDP/colección
 * Loader, mobile nav, cart drawer, legal overlays, product form, sticky ATC, FAQ.
 */
(function () {
  'use strict';

  var LOADER_MAX_MS = 1200;
  var LOADER_MIN_MS = 1000;
  var FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /* —— Brand loader —— */
  function isInStoreHop() {
    return document.documentElement.classList.contains('is-in-store-hop');
  }

  function dismissLoader() {
    var loader = document.querySelector('[data-brand-loader]');
    if (!loader) return;

    if (isInStoreHop()) {
      loader.classList.add('is-done');
      loader.setAttribute('hidden', '');
      loader.setAttribute('aria-hidden', 'true');
      return;
    }

    var reduceMotion =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var delay = reduceMotion ? 80 : LOADER_MIN_MS;
    var maxWait = reduceMotion ? 120 : LOADER_MAX_MS;
    var started = Date.now();
    var hideScheduled = false;

    function hide() {
      if (hideScheduled) return;
      hideScheduled = true;
      var elapsed = Date.now() - started;
      var remaining = Math.max(0, delay - elapsed);
      window.setTimeout(function () {
        loader.classList.add('is-done');
        window.setTimeout(function () {
          loader.setAttribute('hidden', '');
          loader.setAttribute('aria-hidden', 'true');
        }, reduceMotion ? 80 : 600);
      }, remaining);
    }

    if (document.readyState === 'complete') {
      hide();
    } else {
      window.addEventListener('load', hide, { once: true });
      window.setTimeout(hide, maxWait);
    }
  }

  /* —— Mobile nav —— */
  function initNav() {
    var header = document.querySelector('[data-site-header]');
    if (!header) return;

    var toggle = header.querySelector('[data-nav-toggle]');
    var panel = header.querySelector('[data-nav-panel]');
    var backdrop = header.querySelector('[data-nav-backdrop]');
    if (!toggle || !panel) return;

    var openLabel = toggle.getAttribute('data-label-open') || toggle.getAttribute('aria-label') || '';
    var closeLabel = toggle.getAttribute('data-label-close') || '';

    function isOpen() {
      return toggle.getAttribute('aria-expanded') === 'true';
    }

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      header.classList.toggle('is-nav-open', open);
      if (backdrop) {
        backdrop.hidden = !open;
      }
      document.body.classList.toggle('has-nav-open', open);
      if (openLabel || closeLabel) {
        toggle.setAttribute('aria-label', open ? closeLabel || openLabel : openLabel);
      }
      if (open) {
        var first = panel.querySelector(FOCUSABLE);
        if (first) first.focus();
      } else {
        toggle.focus();
      }
    }

    toggle.addEventListener('click', function () {
      setOpen(!isOpen());
    });

    if (backdrop) {
      backdrop.addEventListener('click', function () {
        setOpen(false);
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && isOpen()) {
        var openProductos = header.querySelector('[data-productos-nav].is-open');
        if (openProductos) return;
        setOpen(false);
      }
    });

    panel.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        if (isOpen()) setOpen(false);
      });
    });
  }

  /* —— Cart drawer helpers —— */
  var cartDrawerApi = {
    open: function () {},
    close: function () {}
  };

  function updateCartCount(count) {
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = String(count);
    });
  }

  function refreshCartCount() {
    return fetch(shopRoot() + 'cart.js', {
      headers: { Accept: 'application/json' }
    })
      .then(function (res) {
        if (!res.ok) throw new Error('cart');
        return res.json();
      })
      .then(function (cart) {
        updateCartCount(cart.item_count || 0);
        return cart;
      });
  }

  function shopRoot() {
    return window.Shopify && window.Shopify.routes && window.Shopify.routes.root
      ? window.Shopify.routes.root
      : '/';
  }

  function cartAddUrl() {
    return shopRoot() + 'cart/add.js';
  }

  function cartChangeUrl() {
    return shopRoot() + 'cart/change.js';
  }

  /**
   * Shared ATC: posts to cart/add.js, refreshes badge, opens drawer.
   * @param {number} variantId
   * @param {number} [quantity]
   * @returns {Promise}
   */
  function addToCart(variantId, quantity) {
    var qty = Math.max(1, quantity || 1);
    var id = Number(variantId);
    if (!id) return Promise.reject(new Error('variant'));

    return fetch(cartAddUrl(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({
        items: [{ id: id, quantity: qty }]
      })
    })
      .then(function (res) {
        if (!res.ok) throw new Error('add');
        return res.json();
      })
      .then(function () {
        return refreshCartCount();
      })
      .then(function (cart) {
        syncCart(cart);
        cartDrawerApi.open();
        return cart;
      });
  }

  function focusCartToggle() {
    var toggle = document.querySelector('[data-cart-toggle]');
    if (toggle) toggle.focus();
  }

  function getDrawerFocusable(root) {
    return Array.prototype.filter.call(
      root.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])'
      ),
      function (el) {
        if (el.tabIndex < 0) return false;
        if (el.closest('[hidden]')) return false;
        return true;
      }
    );
  }

  function initCartDrawer() {
    var drawer = document.querySelector('[data-cart-drawer]');
    var toggles = document.querySelectorAll('[data-cart-toggle]');
    if (!drawer || !toggles.length) return;

    function setExpanded(open) {
      toggles.forEach(function (btn) {
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    function openDrawer() {
      if (drawer.open) return;
      if (typeof drawer.showModal === 'function') {
        drawer.showModal();
      } else {
        drawer.setAttribute('open', '');
      }
      setExpanded(true);
      var closeBtn = drawer.querySelector('[data-cart-close]');
      if (closeBtn) closeBtn.focus();
    }

    function closeDrawer() {
      if (!drawer.open && !drawer.hasAttribute('open')) return;
      if (typeof drawer.close === 'function' && drawer.open) {
        drawer.close();
      } else {
        drawer.removeAttribute('open');
        setExpanded(false);
        focusCartToggle();
      }
    }

    cartDrawerApi.open = openDrawer;
    cartDrawerApi.close = closeDrawer;

    toggles.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (drawer.open) closeDrawer();
        else openDrawer();
      });
    });

    drawer.addEventListener('click', function (event) {
      var closer = event.target.closest('[data-cart-close]');
      if (closer && drawer.contains(closer)) {
        if (closer.tagName === 'BUTTON') event.preventDefault();
        closeDrawer();
        return;
      }
      if (event.target === drawer) closeDrawer();
    });

    drawer.addEventListener('close', function () {
      setExpanded(false);
      focusCartToggle();
    });

    drawer.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeDrawer();
    });

    drawer.addEventListener('keydown', function (event) {
      if (!drawer.open && !drawer.hasAttribute('open')) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key !== 'Tab') return;
      var items = getDrawerFocusable(drawer);
      if (!items.length) {
        event.preventDefault();
        return;
      }
      var first = items[0];
      var last = items[items.length - 1];
      var active = document.activeElement;
      if (event.shiftKey && (active === first || !drawer.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !drawer.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function moneyContext(node) {
    var root = (node && node.closest('[data-money-format]')) || document.querySelector('[data-money-format]');
    return {
      format: (root && root.getAttribute('data-money-format')) || '${{amount}}',
      currency: (root && root.getAttribute('data-currency')) || ''
    };
  }

  function paintLocalLine(row, qty) {
    if (!row) return;
    var unit = Number(row.getAttribute('data-unit-price'));
    var price = row.querySelector('[data-line-price]');
    if (!price || !isFinite(unit)) return;
    var ctx = moneyContext(row);
    price.textContent = formatMoney(Math.round(unit * qty), ctx.format);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cartCopy() {
    var drawer = document.querySelector('[data-cart-drawer]');
    return {
      empty: (drawer && drawer.getAttribute('data-label-empty')) || '',
      emptyCta: (drawer && drawer.getAttribute('data-label-empty-cta')) || '',
      remove: (drawer && drawer.getAttribute('data-label-remove')) || '',
      removeItem: (drawer && drawer.getAttribute('data-label-remove-item')) || '',
      decrease: (drawer && drawer.getAttribute('data-label-decrease')) || '',
      increase: (drawer && drawer.getAttribute('data-label-increase')) || '',
      quantity: (drawer && drawer.getAttribute('data-label-quantity')) || '',
      subtotal: (drawer && drawer.getAttribute('data-label-subtotal')) || '',
      view: (drawer && drawer.getAttribute('data-label-view')) || '',
      checkout: (drawer && drawer.getAttribute('data-label-checkout')) || '',
      note: (drawer && drawer.getAttribute('data-label-note')) || '',
      error: (drawer && drawer.getAttribute('data-label-error')) || '',
      productsUrl: (drawer && drawer.getAttribute('data-url-products')) || '/collections/all',
      cartUrl: (drawer && drawer.getAttribute('data-url-cart')) || '/cart'
    };
  }

  function itemKeys(cart) {
    return (cart.items || [])
      .map(function (item) {
        return item.key;
      })
      .join('|');
  }

  function lineImage(item, size) {
    var src = (item.featured_image && item.featured_image.url) || item.image || '';
    if (!src) return '';
    if (src.indexOf('//') === 0) src = 'https:' + src;
    return src + (src.indexOf('?') === -1 ? '?' : '&') + 'width=' + size;
  }

  function formatCartAmount(cents, node, withCurrency) {
    var ctx = moneyContext(node);
    var text = formatMoney(cents, ctx.format);
    if (withCurrency && ctx.currency && text.indexOf(ctx.currency) === -1) {
      text += ' ' + ctx.currency;
    }
    return text;
  }

  function emptyHtml(inDrawer) {
    var copy = cartCopy();
    var close = inDrawer ? ' data-cart-close' : '';
    return (
      '<div class="cart-empty">' +
      '<p class="cart-empty__mark" aria-hidden="true">🐱</p>' +
      '<p class="cart-empty__text">' + esc(copy.empty) + '</p>' +
      '<a class="button button--pill" href="' + esc(copy.productsUrl) + '"' + close + ' data-cta-press>' +
      esc(copy.emptyCta) +
      '</a></div>'
    );
  }

  function statusHtml() {
    var copy = cartCopy();
    return (
      '<p class="visually-hidden" data-cart-status role="status" aria-live="polite" data-error="' +
      esc(copy.error) +
      '"></p>'
    );
  }

  function stepperHtml(item, opts) {
    var copy = cartCopy();
    var qtyLabel = copy.quantity + ' — ' + (item.product_title || item.title || '');
    var compact = opts.compact ? ' qty-stepper--compact' : '';
    var name = opts.name ? ' name="' + esc(opts.name) + '"' : '';
    return (
      '<div class="qty-stepper' + compact + '" data-cart-stepper data-cart-live="true">' +
      '<button type="button" data-qty-step="-1" aria-label="' + esc(copy.decrease) + '"><span aria-hidden="true">−</span></button>' +
      '<input id="' + esc(opts.id) + '" class="qty-stepper__input" type="number" min="0" inputmode="numeric" value="' +
      esc(item.quantity) + '"' + name + ' aria-label="' + esc(qtyLabel) + '">' +
      '<button type="button" data-qty-step="1" aria-label="' + esc(copy.increase) + '"><span aria-hidden="true">+</span></button>' +
      '</div>'
    );
  }

  function variantHtml(item) {
    if (item.product_has_only_default_variant) return '';
    if (!item.variant_title || item.variant_title === 'Default Title') return '';
    return '<p class="cart-drawer__item-variant">' + esc(item.variant_title) + '</p>';
  }

  function thumbHtml(item, size, klass, tab) {
    var src = lineImage(item, size);
    if (!src) return '';
    var alt = (item.featured_image && item.featured_image.alt) || item.product_title || item.title || '';
    return (
      '<a href="' + esc(item.url) + '" class="' + klass + '"' + (tab ? ' tabindex="-1"' : '') + '>' +
      '<img src="' + esc(src) + '" alt="' + esc(alt) + '" width="' + size + '" height="' + size + '">' +
      '</a>'
    );
  }

  function removeHref(item) {
    return shopRoot() + 'cart/change?id=' + encodeURIComponent(item.key) + '&quantity=0';
  }

  function drawerItemsHtml(cart) {
    var copy = cartCopy();
    var node = document.querySelector('[data-cart-drawer]');
    var html = '<ul class="cart-drawer__list" role="list">';
    (cart.items || []).forEach(function (item, index) {
      var title = item.product_title || item.title || '';
      var removeLabel = copy.removeItem.replace('__TITLE__', title);
      html +=
        '<li class="cart-drawer__item" data-line-key="' + esc(item.key) + '" data-unit-price="' +
        esc(item.final_price) + '" data-qty-committed="' + esc(item.quantity) + '">' +
        thumbHtml(item, 192, 'cart-drawer__thumb', true) +
        '<div class="cart-drawer__item-info">' +
        '<a href="' + esc(item.url) + '" class="cart-drawer__item-title">' + esc(title) + '</a>' +
        variantHtml(item) +
        stepperHtml(item, { compact: true, id: 'DrawerQty-' + (index + 1) }) +
        '<a href="' + esc(removeHref(item)) + '" class="cart-drawer__remove" aria-label="' + esc(removeLabel) + '">' +
        esc(copy.remove) + '</a></div>' +
        '<p class="cart-drawer__item-price" data-line-price>' + esc(formatCartAmount(item.final_line_price, node, false)) + '</p>' +
        '</li>';
    });
    return html + '</ul>';
  }

  function drawerFooterHtml(cart) {
    var copy = cartCopy();
    var node = document.querySelector('[data-cart-drawer]');
    return (
      '<div class="cart-drawer__footer">' +
      '<p class="cart-drawer__subtotal"><span>' + esc(copy.subtotal) + '</span>' +
      '<strong data-cart-subtotal data-with-currency>' + esc(formatCartAmount(cart.total_price, node, true)) + '</strong></p>' +
      '<a class="button button--secondary button--pill" href="' + esc(copy.cartUrl) + '" data-cta-press>' + esc(copy.view) + '</a>' +
      '<form action="' + esc(copy.cartUrl) + '" method="post">' +
      '<button type="submit" name="checkout" class="button button--pill" data-cta-press>' + esc(copy.checkout) + '</button>' +
      '</form>' + statusHtml() + '</div>'
    );
  }

  function cartPageFormHtml(cart) {
    var copy = cartCopy();
    var page = document.querySelector('[data-cart-page]');
    var html =
      '<form action="' + esc(copy.cartUrl) + '" method="post" id="cart" class="main-cart__form">' +
      '<ul class="main-cart__list" role="list">';
    (cart.items || []).forEach(function (item, index) {
      var title = item.product_title || item.title || '';
      var removeLabel = copy.removeItem.replace('__TITLE__', title);
      var variant = '';
      if (!item.product_has_only_default_variant && item.variant_title && item.variant_title !== 'Default Title') {
        variant = '<p class="main-cart__item-variant">' + esc(item.variant_title) + '</p>';
      }
      html +=
        '<li class="main-cart__item" data-line-key="' + esc(item.key) + '" data-unit-price="' +
        esc(item.final_price) + '" data-qty-committed="' + esc(item.quantity) + '">' +
        thumbHtml(item, 240, 'main-cart__thumb', false) +
        '<div class="main-cart__item-info">' +
        '<a href="' + esc(item.url) + '" class="main-cart__item-title">' + esc(title) + '</a>' +
        variant +
        '<p class="main-cart__item-line-price" data-line-price>' + esc(formatCartAmount(item.final_line_price, page, false)) + '</p>' +
        '<a href="' + esc(removeHref(item)) + '" class="main-cart__remove" aria-label="' + esc(removeLabel) + '">' +
        esc(copy.remove) + '</a></div>' +
        stepperHtml(item, { compact: false, id: 'CartPageQty-' + (index + 1), name: 'updates[]' }) +
        '</li>';
    });
    html +=
      '</ul><div class="main-cart__summary">' +
      '<p class="main-cart__subtotal"><span>' + esc(copy.subtotal) + '</span>' +
      '<strong data-cart-subtotal data-with-currency>' + esc(formatCartAmount(cart.total_price, page, true)) + '</strong></p>' +
      '<div class="main-cart__actions">' +
      '<button type="submit" name="checkout" class="button button--pill" data-cta-press>' + esc(copy.checkout) + '</button>' +
      '</div><p class="main-cart__note">' + esc(copy.note) + '</p></div></form>';
    return html;
  }

  function paintRows(root, cart) {
    if (!root) return;
    var byKey = Object.create(null);
    (cart.items || []).forEach(function (item) {
      byKey[item.key] = item;
    });
    root.querySelectorAll('[data-line-key]').forEach(function (row) {
      var item = byKey[row.getAttribute('data-line-key')];
      if (!item) {
        row.remove();
        return;
      }
      row.setAttribute('data-unit-price', String(item.final_price));
      row.setAttribute('data-qty-committed', String(item.quantity));
      var input = row.querySelector('.qty-stepper__input');
      if (input && document.activeElement !== input) input.value = String(item.quantity);
      var price = row.querySelector('[data-line-price]');
      if (price) price.textContent = formatCartAmount(item.final_line_price, row, false);
    });
    root.querySelectorAll('[data-cart-subtotal]').forEach(function (el) {
      el.textContent = formatCartAmount(cart.total_price, el, el.hasAttribute('data-with-currency'));
    });
  }

  function syncCart(cart) {
    updateCartCount(cart.item_count || 0);
    var next = itemKeys(cart);
    var drawerBody = document.querySelector('[data-cart-drawer-body]');
    var drawerFoot = document.querySelector('[data-cart-drawer-footer]');
    if (drawerBody && drawerFoot) {
      if ((drawerBody.getAttribute('data-keys') || '') !== next) {
        drawerBody.innerHTML = cart.item_count ? drawerItemsHtml(cart) : emptyHtml(true);
        drawerFoot.innerHTML = cart.item_count ? drawerFooterHtml(cart) : statusHtml();
        drawerBody.setAttribute('data-keys', next);
      } else {
        paintRows(drawerBody.closest('[data-cart-drawer]'), cart);
      }
    }
    var page = document.querySelector('[data-cart-page]');
    if (page) {
      if ((page.getAttribute('data-keys') || '') !== next) {
        page.innerHTML = cart.item_count ? cartPageFormHtml(cart) : emptyHtml(false);
        page.setAttribute('data-keys', next);
      } else {
        paintRows(page, cart);
      }
    }
  }

  function initCartSteppers() {
    var timers = Object.create(null);

    function rowsForKey(key) {
      return Array.prototype.filter.call(document.querySelectorAll('[data-line-key]'), function (row) {
        return row.getAttribute('data-line-key') === key;
      });
    }

    function announceCartError() {
      var status = document.querySelector('[data-cart-status]');
      if (status) status.textContent = status.getAttribute('data-error') || '';
    }

    function commitLine(key, qty) {
      var rows = rowsForKey(key);
      var previous = rows[0] ? rows[0].getAttribute('data-qty-committed') || '1' : '1';
      fetch(cartChangeUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({ id: key, quantity: qty })
      })
        .then(function (res) {
          if (!res.ok) throw new Error('change');
          return res.json();
        })
        .then(function (cart) {
          var status = document.querySelector('[data-cart-status]');
          if (status) status.textContent = '';
          syncCart(cart);
        })
        .catch(function () {
          rowsForKey(key).forEach(function (row) {
            var input = row.querySelector('.qty-stepper__input');
            if (input) input.value = previous;
            paintLocalLine(row, parseInt(previous, 10) || 0);
          });
          announceCartError();
        });
    }

    function scheduleLine(key, qty) {
      window.clearTimeout(timers[key]);
      timers[key] = window.setTimeout(function () {
        commitLine(key, qty);
      }, 180);
    }

    function applyQty(stepper, next) {
      var input = stepper.querySelector('.qty-stepper__input');
      if (!input) return;
      var qty = Math.max(0, next);
      input.value = String(qty);
      var row = stepper.closest('[data-line-key]');
      if (!row) return;
      var key = row.getAttribute('data-line-key');
      if (stepper.getAttribute('data-cart-live') === 'true' && key) {
        rowsForKey(key).forEach(function (line) {
          var lineInput = line.querySelector('.qty-stepper__input');
          if (lineInput) lineInput.value = String(qty);
          paintLocalLine(line, qty);
        });
        scheduleLine(key, qty);
      } else {
        paintLocalLine(row, qty);
      }
    }

    document.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-qty-step]');
      if (!btn) return;
      var stepper = btn.closest('[data-cart-stepper]');
      if (!stepper) return;
      var input = stepper.querySelector('.qty-stepper__input');
      if (!input) return;
      var step = Number(btn.getAttribute('data-qty-step')) || 0;
      applyQty(stepper, (parseInt(input.value, 10) || 0) + step);
    });

    document.addEventListener('change', function (event) {
      var input = event.target;
      if (!input.classList || !input.classList.contains('qty-stepper__input')) return;
      var stepper = input.closest('[data-cart-stepper]');
      if (!stepper) return;
      applyQty(stepper, parseInt(input.value, 10) || 0);
    });
  }

  /* —— Legal policy overlays —— */
  function initLegalDialogs() {
    var dialogs = document.querySelectorAll('[data-legal-dialog]');
    if (!dialogs.length) return;

    var lastTrigger = null;
    var switching = false;
    var aliases = {
      terminos: 'terms',
      'terminos-y-condiciones': 'terms',
      terms: 'terms',
      devoluciones: 'returns',
      'politica-de-devoluciones': 'returns',
      returns: 'returns'
    };

    function dialogByPolicy(policy) {
      return document.querySelector('[data-legal-dialog][data-legal-policy="' + policy + '"]');
    }

    function openDialog(dialog, trigger) {
      if (!dialog) return;
      lastTrigger = trigger || lastTrigger;
      switching = true;

      dialogs.forEach(function (other) {
        if (other !== dialog && other.open) {
          if (typeof other.close === 'function') other.close();
          else other.removeAttribute('open');
        }
      });
      switching = false;

      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }

      var closeBtn = dialog.querySelector('[data-legal-close]');
      if (closeBtn) closeBtn.focus();

      var hash = dialog.getAttribute('data-legal-hash');
      if (hash && history.replaceState) {
        history.replaceState(null, '', '#' + hash);
      }
    }

    function closeDialog(dialog) {
      if (!dialog) return;
      if (typeof dialog.close === 'function') {
        if (dialog.open) dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }

    function clearHashIfLegal() {
      var raw = (window.location.hash || '').replace('#', '');
      if (!raw || !aliases[raw]) return;
      if (history.replaceState) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }

    function openFromHash() {
      var raw = (window.location.hash || '').replace('#', '');
      var policy = aliases[raw];
      if (!policy) return;
      openDialog(dialogByPolicy(policy), lastTrigger);
    }

    document.querySelectorAll('[data-legal-open]').forEach(function (el) {
      el.addEventListener('click', function (event) {
        event.preventDefault();
        var policy = el.getAttribute('data-legal-open');
        openDialog(dialogByPolicy(policy), el);
      });
    });

    dialogs.forEach(function (dialog) {
      dialog.querySelectorAll('[data-legal-close]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          closeDialog(dialog);
        });
      });

      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) closeDialog(dialog);
      });

      dialog.addEventListener('close', function () {
        if (switching) return;
        clearHashIfLegal();
        if (lastTrigger && typeof lastTrigger.focus === 'function') {
          lastTrigger.focus();
          lastTrigger = null;
        }
      });
    });

    window.addEventListener('hashchange', openFromHash);
    openFromHash();
  }

  /* —— Money (lean Shopify-style) —— */
  function formatMoney(cents, format) {
    if (typeof cents === 'string') cents = cents.replace('.', '');
    var value = (Number(cents) / 100).toFixed(2);
    var fmt = format || '${{amount}}';
    if (fmt.indexOf('{{amount_no_decimals}}') !== -1) {
      return fmt.replace('{{amount_no_decimals}}', String(Math.round(Number(cents) / 100)));
    }
    var withSep = value.replace('.', ',');
    return fmt
      .replace('{{amount_with_comma_separator}}', withSep)
      .replace('{{amount}}', value);
  }

  /* —— Collection sort chip dropdown —— */
  function initCollectionSort() {
    document.querySelectorAll('[data-collection-sort]').forEach(function (root) {
      var btn = root.querySelector('[data-sort-trigger]');
      var menu = root.querySelector('[data-sort-menu]');
      if (!btn || !menu) return;

      function setOpen(open) {
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) menu.removeAttribute('hidden');
        else menu.setAttribute('hidden', '');
      }

      btn.addEventListener('click', function () {
        setOpen(btn.getAttribute('aria-expanded') !== 'true');
      });

      document.addEventListener('click', function (event) {
        if (!root.contains(event.target)) setOpen(false);
      });

      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          setOpen(false);
          btn.focus();
        }
      });
    });
  }

  /* —— FAQ accordion —— */
  function initFaq() {
    document.querySelectorAll('[data-faq-accordion]').forEach(function (root) {
      root.querySelectorAll('[data-faq-trigger]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var expanded = btn.getAttribute('aria-expanded') === 'true';
          var next = !expanded;
          var panelId = btn.getAttribute('aria-controls');
          var panel = panelId ? document.getElementById(panelId) : null;
          var item = btn.closest('.product-faq__item');
          btn.setAttribute('aria-expanded', next ? 'true' : 'false');
          if (item) item.classList.toggle('is-open', next);
          if (panel) {
            if (next) {
              panel.removeAttribute('hidden');
              panel.setAttribute('aria-hidden', 'false');
            } else {
              panel.setAttribute('hidden', '');
              panel.setAttribute('aria-hidden', 'true');
            }
          }
        });
      });
    });
  }

  /* —— Product page —— */
  function initProductPage() {
    var root = document.querySelector('[data-product-page]');
    if (!root) return;

    root.querySelectorAll('.product-page__description, .product-page__benefits').forEach(function (block) {
      block.querySelectorAll('img, picture, video, iframe').forEach(function (node) {
        node.remove();
      });
    });

    var form = root.querySelector('[data-product-form]');
    var jsonEl = root.querySelector('[data-product-json]');
    if (!form || !jsonEl) return;

    var product;
    try {
      product = JSON.parse(jsonEl.textContent);
    } catch (err) {
      return;
    }

    var moneyFormat =
      root.getAttribute('data-money-format') ||
      (window.theme && window.theme.moneyFormat) ||
      '${{amount}}';

    var variantInput = form.querySelector('[data-product-variant-id]');
    var priceCurrent = root.querySelector('[data-current-price]');
    var priceCompare = root.querySelector('[data-compare-price]');
    var availability = root.querySelector('[data-product-availability]');
    var availabilityText = root.querySelector('[data-availability-text]');
    var qtyInput = form.querySelector('[data-product-quantity]');
    var addBtn = form.querySelector('[data-add-to-cart]');
    var addText = form.querySelector('[data-add-to-cart-text]');
    var statusEl = form.querySelector('[data-atc-status]');
    var featuredImg = root.querySelector('[data-featured-image]');
    var sticky = root.querySelector('[data-sticky-atc]');
    var stickyBtn = root.querySelector('[data-sticky-atc-button]');
    var stickyText = root.querySelector('[data-sticky-atc-text]');
    var stickyPrice = root.querySelector('[data-sticky-price]');

    var labels = {
      add: (addText && addText.textContent.trim()) || 'Agregar al carrito',
      sold: 'Agotado',
      available:
        (availabilityText && availabilityText.textContent.trim()) ||
        (availability && availability.textContent.trim()) ||
        'Disponible',
      adding: 'Agregando…',
      added: 'Listo, lo sumamos al carrito',
      error: 'No pudimos agregarlo. Intenta de nuevo.'
    };

    if (statusEl) {
      labels.adding = statusEl.getAttribute('data-label-adding') || labels.adding;
      labels.added = statusEl.getAttribute('data-label-added') || labels.added;
      labels.error = statusEl.getAttribute('data-label-error') || labels.error;
    }

    function getSelectedOptions() {
      var options = [];
      var optionCount = product.options ? product.options.length : 0;
      var i;
      for (i = 0; i < optionCount; i += 1) {
        var radio = form.querySelector(
          'input[data-option-index="' + i + '"]:checked'
        );
        var select = form.querySelector(
          'select[data-option-index="' + i + '"]'
        );
        if (radio) {
          options.push(radio.value);
        } else if (select) {
          options.push(select.value);
        }
      }
      return options;
    }

    function findVariant(options) {
      if (!product.variants) return null;
      return (
        product.variants.find(function (variant) {
          return options.every(function (opt, index) {
            return variant['option' + (index + 1)] === opt;
          });
        }) || null
      );
    }

    function setFeaturedFromUrl(url, srcset, alt) {
      if (!featuredImg || !url) return;
      featuredImg.setAttribute('src', url);
      if (srcset) featuredImg.setAttribute('srcset', srcset);
      if (alt) featuredImg.setAttribute('alt', alt);
    }

    function setThumbActive(mediaId) {
      root.querySelectorAll('[data-thumb]').forEach(function (thumb) {
        var active = String(thumb.getAttribute('data-media-id')) === String(mediaId);
        thumb.classList.toggle('is-active', active);
        thumb.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    function updateVariant(variant) {
      if (!variant) return;

      if (variantInput) variantInput.value = variant.id;

      if (priceCurrent) {
        priceCurrent.textContent = formatMoney(variant.price, moneyFormat);
      }
      if (stickyPrice) {
        stickyPrice.textContent = formatMoney(variant.price, moneyFormat);
      }
      if (priceCompare) {
        if (variant.compare_at_price && variant.compare_at_price > variant.price) {
          priceCompare.textContent = formatMoney(variant.compare_at_price, moneyFormat);
          priceCompare.hidden = false;
        } else {
          priceCompare.textContent = '';
          priceCompare.hidden = true;
        }
      }

      var available = !!variant.available;
      if (availabilityText) {
        availabilityText.textContent = available ? labels.available : labels.sold;
      }
      if (availability) {
        if (available) {
          availability.removeAttribute('data-unavailable');
        } else {
          availability.setAttribute('data-unavailable', '');
        }
      }
      if (addBtn) addBtn.disabled = !available;
      if (stickyBtn) stickyBtn.disabled = !available;
      if (addText) addText.textContent = available ? labels.add : labels.sold;
      if (stickyText) stickyText.textContent = available ? labels.add : labels.sold;

      if (variant.featured_media && variant.featured_media.id) {
        var mediaId = variant.featured_media.id;
        var thumb = root.querySelector('[data-thumb][data-media-id="' + mediaId + '"]');
        if (thumb) {
          setFeaturedFromUrl(
            thumb.getAttribute('data-media-url'),
            thumb.getAttribute('data-media-srcset'),
            thumb.getAttribute('data-media-alt')
          );
          setThumbActive(mediaId);
        }
      }
    }

    function getVariantMax(variant) {
      if (
        variant &&
        variant.inventory_management &&
        variant.inventory_policy !== 'continue' &&
        typeof variant.inventory_quantity === 'number' &&
        variant.inventory_quantity > 0
      ) {
        return variant.inventory_quantity;
      }
      return null;
    }

    function clampQty(value, variant) {
      var qty = Math.max(1, parseInt(value, 10) || 1);
      var max = getVariantMax(variant);
      if (max != null && qty > max) qty = max;
      return qty;
    }

    function applyQtyBounds(variant) {
      if (!qtyInput) return;
      var max = getVariantMax(variant);
      if (max != null) {
        qtyInput.setAttribute('max', String(max));
      } else {
        qtyInput.removeAttribute('max');
      }
      qtyInput.value = String(clampQty(qtyInput.value, variant));
    }

    function syncOptionLabels(options) {
      options.forEach(function (value, index) {
        var el = form.querySelector('[data-option-current="' + index + '"]');
        if (!el) return;
        var radio = form.querySelector(
          'input[data-option-index="' + index + '"]:checked'
        );
        var clean = radio && radio.getAttribute('data-color-label');
        el.textContent = clean || value;
      });
    }

    function onOptionChange() {
      var options = getSelectedOptions();
      syncOptionLabels(options);
      var variant = findVariant(options);
      if (variant) {
        updateVariant(variant);
        applyQtyBounds(variant);
      }
    }

    form.querySelectorAll('[data-option-index]').forEach(function (el) {
      el.addEventListener('change', onOptionChange);
    });

    form.querySelectorAll('[data-qty-step]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!qtyInput) return;
        var step = Number(btn.getAttribute('data-qty-step')) || 0;
        var variant = findVariant(getSelectedOptions());
        qtyInput.value = String(clampQty(Number(qtyInput.value) + step, variant));
      });
    });

    if (qtyInput) {
      qtyInput.addEventListener('change', function () {
        var variant = findVariant(getSelectedOptions());
        qtyInput.value = String(clampQty(qtyInput.value, variant));
      });
    }

    root.querySelectorAll('[data-thumb]').forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        setFeaturedFromUrl(
          thumb.getAttribute('data-media-url'),
          thumb.getAttribute('data-media-srcset'),
          thumb.getAttribute('data-media-alt')
        );
        setThumbActive(thumb.getAttribute('data-media-id'));
      });
    });

    function setStatus(message, isError) {
      if (!statusEl) return;
      if (!message) {
        statusEl.hidden = true;
        statusEl.textContent = '';
        return;
      }
      statusEl.hidden = false;
      statusEl.textContent = message;
      statusEl.classList.toggle('is-error', !!isError);
    }

    function addToCartFromForm() {
      if (!variantInput || addBtn.disabled) return Promise.resolve();

      var qtyInput = form.querySelector('[data-product-quantity]');
      var quantity = qtyInput ? Math.max(1, parseInt(qtyInput.value, 10) || 1) : 1;
      var id = Number(variantInput.value);

      if (addText) addText.textContent = labels.adding;
      if (stickyText) stickyText.textContent = labels.adding;
      if (addBtn) addBtn.disabled = true;
      if (stickyBtn) stickyBtn.disabled = true;
      setStatus('');

      return addToCart(id, quantity)
        .then(function () {
          setStatus(labels.added, false);
          if (addText) addText.textContent = labels.add;
          if (stickyText) stickyText.textContent = labels.add;
          if (addBtn) addBtn.disabled = false;
          if (stickyBtn) stickyBtn.disabled = false;
        })
        .catch(function () {
          setStatus(labels.error, true);
          if (addText) addText.textContent = labels.add;
          if (stickyText) stickyText.textContent = labels.add;
          if (addBtn) addBtn.disabled = false;
          if (stickyBtn) stickyBtn.disabled = false;
        });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      addToCartFromForm();
    });

    if (stickyBtn) {
      stickyBtn.addEventListener('click', function () {
        addToCartFromForm();
      });
    }

    /* Sticky ATC: show when main form leaves viewport (mobile CSS gates visibility) */
    if (sticky && 'IntersectionObserver' in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              sticky.setAttribute('hidden', '');
              document.body.classList.remove('has-sticky-atc');
            } else {
              sticky.removeAttribute('hidden');
              document.body.classList.add('has-sticky-atc');
            }
          });
        },
        { root: null, threshold: 0, rootMargin: '0px' }
      );
      observer.observe(form);
    }
  }

  /* —— Productos: acordeón solo móvil; desktop muestra categorías siempre —— */
  function initProductosNav() {
    var groups = document.querySelectorAll('[data-productos-nav]');
    if (!groups.length) return;

    var mobileNav =
      window.matchMedia && window.matchMedia('(max-width: 989px)');

    groups.forEach(function (group) {
      var toggle = group.querySelector('[data-productos-toggle]');
      var panel = group.querySelector('[data-productos-panel]');

      function isOpen() {
        return group.classList.contains('is-open');
      }

      function setOpen(open) {
        group.classList.toggle('is-open', open);
        if (toggle) {
          toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        }
        if (panel) {
          panel.setAttribute('aria-hidden', open ? 'false' : 'true');
        }
      }

      function isMobile() {
        return mobileNav && mobileNav.matches;
      }

      function syncMode() {
        if (isMobile()) {
          group.classList.add('is-enhanced');
          setOpen(false);
        } else {
          group.classList.remove('is-enhanced');
          group.classList.remove('is-open');
          if (toggle) toggle.setAttribute('aria-expanded', 'false');
          if (panel) panel.setAttribute('aria-hidden', 'true');
        }
      }

      if (toggle) {
        toggle.addEventListener('click', function (event) {
          if (!isMobile()) return;
          event.preventDefault();
          event.stopPropagation();
          setOpen(!isOpen());
        });
      }

      document.addEventListener('keydown', function (event) {
        if (!isMobile()) return;
        if (event.key === 'Escape' && isOpen()) {
          setOpen(false);
          if (toggle) toggle.focus();
        }
      });

      document.addEventListener('click', function (event) {
        if (!isMobile()) return;
        if (!group.contains(event.target)) {
          setOpen(false);
        }
      });

      syncMode();
      if (mobileNav) {
        if (mobileNav.addEventListener) {
          mobileNav.addEventListener('change', syncMode);
        } else if (mobileNav.addListener) {
          mobileNav.addListener(syncMode);
        }
      }
    });
  }

  /* —— Home below-fold reveals (once; after loader) —— */
  function whenLoaderSettled(callback) {
    if (isInStoreHop()) {
      callback();
      return;
    }

    var loader = document.querySelector('[data-brand-loader]');
    if (!loader || loader.hasAttribute('hidden')) {
      callback();
      return;
    }

    var settled = false;
    function done() {
      if (settled) return;
      settled = true;
      callback();
    }

    var mo = new MutationObserver(function () {
      if (loader.hasAttribute('hidden')) {
        mo.disconnect();
        done();
      }
    });
    mo.observe(loader, { attributes: true, attributeFilter: ['hidden'] });
    /* Safety: never block reveals forever if loader stuck */
    window.setTimeout(function () {
      mo.disconnect();
      done();
    }, LOADER_MAX_MS + 800);
  }

  /* —— Home hero presence (once, after loader) —— */
  function initHeroPresence() {
    var hero = document.querySelector('[data-hero-presence]');
    if (!hero) return;

    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      hero.classList.add('is-ready');
      return;
    }

    whenLoaderSettled(function () {
      window.requestAnimationFrame(function () {
        hero.classList.add('is-ready');
      });
    });
  }

  /* —— Header chrome presence (scale from center, after loader if present) —— */
  function initChromePresence() {
    var chrome = document.querySelector('.site-header__chrome');
    if (!chrome) return;

    if (
      isInStoreHop() ||
      (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      chrome.classList.add('is-ready');
      return;
    }

    whenLoaderSettled(function () {
      window.requestAnimationFrame(function () {
        chrome.classList.add('is-ready');
      });
    });
  }

  /* —— PDP + FAQ presence (once, after loader; 0.2s like listing, not hero) —— */
  function initProductPresence() {
    var roots = document.querySelectorAll('[data-product-presence]');
    if (!roots.length) return;

    function ready() {
      roots.forEach(function (root) {
        root.classList.add('is-ready');
      });
    }

    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      ready();
      return;
    }

    whenLoaderSettled(function () {
      window.requestAnimationFrame(ready);
    });
  }

  /* —— Search page presence (once, after loader if present) —— */
  function initSearchPresence() {
    var page = document.querySelector('[data-search-presence]');
    if (!page) return;

    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      page.classList.add('is-ready');
      return;
    }

    whenLoaderSettled(function () {
      window.requestAnimationFrame(function () {
        page.classList.add('is-ready');
      });
    });
  }

  /* —— Collection plate + listing presence (once, after loader if present) —— */
  function initPlatePresence() {
    var page = document.querySelector('[data-collection-presence]');
    var plate = document.querySelector('[data-plate-presence]');
    if (!page && !plate) return;

    function ready() {
      if (page) page.classList.add('is-ready');
      if (plate) plate.classList.add('is-ready');
    }

    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      ready();
      return;
    }

    whenLoaderSettled(function () {
      window.requestAnimationFrame(ready);
    });
  }

  /* —— Products hub presence (once, after loader; fill under measured header) —— */
  function initHubPresence() {
    var hub = document.querySelector('[data-hub-presence]');
    if (!hub) return;

    function syncHubChrome() {
      var header = document.querySelector('.site-header');
      if (!header) return;
      hub.style.setProperty('--hub-chrome', header.offsetHeight + 'px');
    }

    syncHubChrome();
    window.addEventListener('resize', syncHubChrome, { passive: true });

    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      hub.classList.add('is-ready');
      return;
    }

    /* Hop: middle still enters; loader already skipped via whenLoaderSettled */
    whenLoaderSettled(function () {
      window.requestAnimationFrame(function () {
        hub.classList.add('is-ready');
      });
    });
  }

  /* —— Home hero carousel (crossfade autoplay + expert pick sync) —— */
  function initHeroCarousel() {
    var hero = document.querySelector('[data-hero-carousel]');
    if (!hero) return;

    var slides = hero.querySelectorAll('[data-hero-slide]');
    if (slides.length < 2) return;

    var startAttr = hero.getAttribute('data-hero-start');
    var index =
      startAttr !== null && startAttr !== ''
        ? parseInt(startAttr, 10)
        : Math.floor(Math.random() * slides.length);
    if (isNaN(index) || index < 0 || index >= slides.length) {
      index = Math.floor(Math.random() * slides.length);
    }

    var reducedMotion =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var picks = null;
    var picksEl = hero.querySelector('[data-hero-picks]');
    if (picksEl) {
      try {
        picks = JSON.parse(picksEl.textContent);
      } catch (err) {
        picks = null;
      }
    }

    var pickRoot = hero.querySelector('[data-hero-pick]');
    var pickBody = hero.querySelector('[data-hero-pick-body]');
    var titleEl = hero.querySelector('[data-hero-title]');
    var reasonEl = hero.querySelector('[data-hero-reason]');
    var priceEl = hero.querySelector('[data-hero-price]');
    var variantInput = hero.querySelector('[data-hero-variant-id]');
    var atcBtn = hero.querySelector('[data-hero-atc]');
    var atcText = hero.querySelector('[data-hero-atc-text]');
    var colLink = hero.querySelector('[data-hero-collection-link]');
    var statusEl = hero.querySelector('[data-hero-atc-status]');
    var chips = hero.querySelectorAll('[data-hero-chip]');
    var atcForm = hero.querySelector('[data-hero-atc-form]');
    var currentNeed = null;
    var pickSwapTimer = null;

    function setStatus(message, isError) {
      if (!statusEl) return;
      if (!message) {
        statusEl.hidden = true;
        statusEl.textContent = '';
        return;
      }
      statusEl.hidden = false;
      statusEl.textContent = message;
      statusEl.classList.toggle('is-error', !!isError);
    }

    function resolveNeed(need) {
      if (picks && need && picks[need]) return need;
      if (!picks) return need;
      var order = ['rascar', 'descansar', 'beber'];
      for (var n = 0; n < order.length; n++) {
        if (picks[order[n]]) return order[n];
      }
      return need;
    }

    function applyPick(need, animate) {
      need = resolveNeed(need);
      if (!picks || !need || !picks[need]) return;
      var pick = picks[need];
      var same = currentNeed === need;
      currentNeed = need;

      function write() {
        if (titleEl) {
          titleEl.textContent = pick.title;
          titleEl.setAttribute('href', pick.url);
        }
        if (reasonEl) reasonEl.textContent = pick.reason;
        if (priceEl) {
          priceEl.textContent =
            pick.priceFormatted ||
            formatMoney(
              pick.price,
              hero.getAttribute('data-money-format') ||
                (window.theme && window.theme.moneyFormat) ||
                '${{amount}}'
            );
        }
        if (variantInput) variantInput.value = String(pick.variantId);
        if (atcBtn) atcBtn.disabled = !pick.available;
        if (atcText && statusEl) {
          atcText.textContent = pick.available
            ? statusEl.getAttribute('data-label-add') || 'Agregar al carrito'
            : statusEl.getAttribute('data-label-sold') || 'Agotado';
        }
        if (colLink) {
          colLink.setAttribute('href', pick.collectionUrl);
          colLink.textContent = pick.collectionLabel;
        }
        chips.forEach(function (chip) {
          var on = chip.getAttribute('data-need') === need;
          chip.classList.toggle('is-active', on);
          chip.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      if (same || !animate || reducedMotion || !pickBody) {
        write();
        if (pickBody) pickBody.classList.remove('is-swapping');
        return;
      }

      if (pickSwapTimer) window.clearTimeout(pickSwapTimer);
      pickBody.classList.add('is-swapping');
      pickSwapTimer = window.setTimeout(function () {
        write();
        pickBody.classList.remove('is-swapping');
        pickSwapTimer = null;
      }, 140);
    }

    /* Instant first frame — no crossfade on the random pick */
    if (!hero.hasAttribute('data-hero-start')) {
      hero.classList.add('is-carousel-boot');
      for (var i = 0; i < slides.length; i++) {
        if (i === index) {
          slides[i].classList.add('is-active');
          slides[i].setAttribute('loading', 'eager');
          slides[i].setAttribute('fetchpriority', 'high');
        } else {
          slides[i].classList.remove('is-active');
          slides[i].removeAttribute('fetchpriority');
        }
      }
      hero.setAttribute('data-hero-start', String(index));
      window.requestAnimationFrame(function () {
        hero.classList.remove('is-carousel-boot');
      });
    } else {
      window.requestAnimationFrame(function () {
        hero.classList.remove('is-carousel-boot');
      });
    }

    applyPick(slides[index].getAttribute('data-need'), false);

    var interval = parseInt(hero.getAttribute('data-hero-interval'), 10);
    if (!interval || interval < 3000) interval = 10000;

    var timer = null;
    var paused = false;

    function goTo(next, animatePick) {
      slides[index].classList.remove('is-active');
      index = ((next % slides.length) + slides.length) % slides.length;
      slides[index].classList.add('is-active');
      applyPick(slides[index].getAttribute('data-need'), animatePick !== false);
    }

    function tick() {
      if (paused) return;
      goTo(index + 1, true);
    }

    function start() {
      stop();
      if (reducedMotion) return;
      timer = window.setInterval(tick, interval);
    }

    function stop() {
      if (timer) {
        window.clearInterval(timer);
        timer = null;
      }
    }

    function pause() {
      paused = true;
      stop();
    }

    function resume() {
      paused = false;
      start();
    }

    function goToNeed(need) {
      if (!need) return;
      var target = -1;
      for (var s = 0; s < slides.length; s++) {
        if (slides[s].getAttribute('data-need') === need) {
          target = s;
          break;
        }
      }
      if (target < 0) return;
      goTo(target, true);
      resume();
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        goToNeed(chip.getAttribute('data-need'));
      });
    });

    if (atcForm) {
      atcForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!variantInput || !atcBtn || atcBtn.disabled) return;
        var id = Number(variantInput.value);
        var labelAdd =
          (statusEl && statusEl.getAttribute('data-label-add')) ||
          'Agregar al carrito';
        var labelAdding =
          (statusEl && statusEl.getAttribute('data-label-adding')) ||
          'Agregando…';
        var labelAdded =
          (statusEl && statusEl.getAttribute('data-label-added')) ||
          'Listo, lo sumamos al carrito';
        var labelError =
          (statusEl && statusEl.getAttribute('data-label-error')) ||
          'No pudimos agregarlo. Intenta de nuevo.';

        if (atcText) atcText.textContent = labelAdding;
        atcBtn.disabled = true;
        setStatus('');
        pause();

        addToCart(id, 1)
          .then(function () {
            setStatus(labelAdded, false);
            if (atcText) atcText.textContent = labelAdd;
            atcBtn.disabled = false;
          })
          .catch(function () {
            setStatus(labelError, true);
            if (atcText) atcText.textContent = labelAdd;
            atcBtn.disabled = false;
            resume();
          });
      });
    }

    if (pickRoot) {
      pickRoot.addEventListener('mouseenter', pause);
      pickRoot.addEventListener('mouseleave', function () {
        var drawer = document.querySelector('[data-cart-drawer]');
        if (drawer && drawer.open) return;
        resume();
      });
      pickRoot.addEventListener('focusin', pause);
      pickRoot.addEventListener('focusout', function (event) {
        if (pickRoot.contains(event.relatedTarget)) return;
        var drawer = document.querySelector('[data-cart-drawer]');
        if (drawer && drawer.open) return;
        resume();
      });
    }

    var drawer = document.querySelector('[data-cart-drawer]');
    if (drawer) {
      drawer.addEventListener('close', resume);
    }

    if (!reducedMotion) {
      whenLoaderSettled(function () {
        start();
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else if (!paused) start();
    });
  }

  /* —— Home below-fold reveals (once; ease-out, no scrub rewind) —— */
  function initHomeReveal() {
    if (!('IntersectionObserver' in window)) return;
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      document.querySelectorAll('[data-reveal-section]').forEach(function (el) {
        el.classList.add('is-inview');
      });
      return;
    }

    whenLoaderSettled(function () {
      var sections = document.querySelectorAll('[data-reveal-section]');
      if (!sections.length) return;

      var deferred = [];

      sections.forEach(function (el) {
        /* First-fold trust band: reveal on load (observer -10% would miss it) */
        if (el.classList.contains('home-trust')) {
          el.classList.add('is-inview');
          return;
        }
        deferred.push(el);
      });

      if (!deferred.length) return;

      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            entry.target.classList.add('is-inview');
            observer.unobserve(entry.target);
          });
        },
        { rootMargin: '0px 0px -10% 0px', threshold: 0.12 }
      );

      deferred.forEach(function (el) {
        observer.observe(el);
      });
    });
  }

  /* —— Predictive search (header + /search) —— */
  function initPredictiveSearch() {
    var forms = document.querySelectorAll('[data-predictive-search]');
    if (!forms.length) return;

    forms.forEach(function (form) {
      var input = form.querySelector('[data-predictive-input]');
      var panel = form.querySelector('[data-predictive-panel]');
      var listbox = form.querySelector('[data-predictive-listbox]');
      var pending = form.querySelector('[data-predictive-pending]');
      var status = form.querySelector('[data-predictive-status]');
      if (!input || !panel || !listbox) return;

      var endpoint = form.getAttribute('data-predictive-url') || '/search/suggest';
      var controller = null;
      var debounceTimer = null;
      var pendingTimer = null;
      var activeIndex = -1;

      function options() {
        return listbox.querySelectorAll('[data-predictive-option]');
      }

      function setExpanded(open) {
        input.setAttribute('aria-expanded', open ? 'true' : 'false');
        panel.hidden = !open;
        form.classList.toggle('is-open', open);
        if (!open) {
          activeIndex = -1;
          input.removeAttribute('aria-activedescendant');
          options().forEach(function (el) {
            el.removeAttribute('aria-selected');
          });
        }
      }

      function announce(message) {
        if (!status) return;
        status.textContent = '';
        window.setTimeout(function () {
          status.textContent = message || '';
        }, 40);
      }

      function hidePending() {
        if (pendingTimer) {
          window.clearTimeout(pendingTimer);
          pendingTimer = null;
        }
        if (pending) pending.hidden = true;
        listbox.removeAttribute('aria-busy');
      }

      function setActive(index, fromKeyboard) {
        var items = options();
        if (!items.length) return;
        if (index < 0) index = items.length - 1;
        if (index >= items.length) index = 0;
        activeIndex = index;
        items.forEach(function (el, i) {
          if (i === index) {
            el.setAttribute('aria-selected', 'true');
            if (el.id) input.setAttribute('aria-activedescendant', el.id);
            if (fromKeyboard && el.scrollIntoView) {
              el.scrollIntoView({ block: 'nearest' });
            }
          } else {
            el.removeAttribute('aria-selected');
          }
        });
      }

      function scopeIds(root) {
        var prefix = input.id || 'search';
        var nodes = root.querySelectorAll('[id]');
        var map = {};
        nodes.forEach(function (el) {
          map[el.id] = prefix + '-' + el.id;
        });
        nodes.forEach(function (el) {
          el.id = map[el.id];
        });
        root.querySelectorAll('[aria-labelledby]').forEach(function (el) {
          var current = el.getAttribute('aria-labelledby');
          if (map[current]) el.setAttribute('aria-labelledby', map[current]);
        });
      }

      function suggestionLabel(count) {
        if (count === 1) return form.getAttribute('data-status-one') || '';
        var other = form.getAttribute('data-status-other') || '';
        return other.replace('__COUNT__', String(count));
      }

      function render(html, term) {
        if (input.value.trim() !== term) return;
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var section = doc.querySelector('#shopify-section-predictive-search, .predictive-search');
        var markup = '';
        if (section) {
          markup = section.classList.contains('predictive-search')
            ? section.outerHTML
            : section.innerHTML;
        }
        hidePending();
        activeIndex = -1;
        input.removeAttribute('aria-activedescendant');
        listbox.innerHTML = markup.trim();
        if (!listbox.querySelector('.predictive-search')) {
          setExpanded(false);
          listbox.innerHTML = '';
          return;
        }
        scopeIds(listbox);
        setExpanded(true);
        var count = options().length;
        if (listbox.querySelector('[data-predictive-empty]')) {
          announce(form.getAttribute('data-status-empty') || '');
        } else if (count > 0) {
          announce(suggestionLabel(count));
        }
      }

      function fetchResults() {
        var term = input.value.trim();
        if (!term) {
          if (controller) controller.abort();
          hidePending();
          listbox.innerHTML = '';
          setExpanded(false);
          announce('');
          return;
        }

        if (controller) controller.abort();
        controller = new AbortController();
        var params = new URLSearchParams();
        params.set('q', term);
        params.set('section_id', 'predictive-search');
        params.set('resources[type]', 'product,query,collection,article,page');
        params.set('resources[limit]', '4');
        params.set('resources[limit_scope]', 'each');
        params.set('resources[options][unavailable_products]', 'last');
        params.set(
          'resources[options][fields]',
          'title,product_type,variants.title,vendor,tag'
        );

        listbox.setAttribute('aria-busy', 'true');
        if (pendingTimer) window.clearTimeout(pendingTimer);
        pendingTimer = window.setTimeout(function () {
          if (listbox.querySelector('[data-predictive-option]')) return;
          if (!pending) return;
          pending.hidden = false;
          pending.textContent = form.getAttribute('data-status-loading') || '';
          setExpanded(true);
          announce(form.getAttribute('data-status-loading') || '');
        }, 160);

        fetch(endpoint + '?' + params.toString(), {
          signal: controller.signal,
          headers: { Accept: 'text/html' }
        })
          .then(function (response) {
            if (!response.ok) throw new Error('suggest');
            return response.text();
          })
          .then(function (html) {
            render(html, term);
          })
          .catch(function (error) {
            if (error && error.name === 'AbortError') return;
            hidePending();
            if (input.value.trim() === term) {
              listbox.innerHTML = '';
              setExpanded(false);
            }
          });
      }

      function schedule() {
        if (debounceTimer) window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(fetchResults, 180);
      }

      input.addEventListener('input', schedule);
      input.addEventListener('search', schedule);

      input.addEventListener('keydown', function (event) {
        var open = input.getAttribute('aria-expanded') === 'true';
        var items = options();

        if (event.key === 'ArrowDown') {
          event.preventDefault();
          if (!open) {
            if (items.length) {
              setExpanded(true);
              setActive(0, true);
            } else {
              fetchResults();
            }
            return;
          }
          setActive(activeIndex + 1, true);
        } else if (event.key === 'ArrowUp') {
          if (!open) return;
          event.preventDefault();
          setActive(activeIndex - 1, true);
        } else if (event.key === 'Escape') {
          if (!open) return;
          event.preventDefault();
          setExpanded(false);
        } else if (event.key === 'Enter' && open && activeIndex >= 0 && items[activeIndex]) {
          event.preventDefault();
          items[activeIndex].click();
        }
      });

      listbox.addEventListener('mouseover', function (event) {
        var option = event.target.closest('[data-predictive-option]');
        if (!option || !listbox.contains(option)) return;
        var items = options();
        var index = Array.prototype.indexOf.call(items, option);
        if (index >= 0 && index !== activeIndex) setActive(index, false);
      });

      input.addEventListener('focus', function () {
        if (input.value.trim() && listbox.querySelector('.predictive-search')) {
          setExpanded(true);
        }
      });

      form.addEventListener('focusout', function () {
        window.setTimeout(function () {
          if (!form.contains(document.activeElement)) setExpanded(false);
        }, 0);
      });

      document.addEventListener('pointerdown', function (event) {
        if (!form.contains(event.target)) setExpanded(false);
      });
    });
  }

  function boot() {
    dismissLoader();
    initNav();
    initPredictiveSearch();
    initProductosNav();
    initCartDrawer();
    initCartSteppers();
    initLegalDialogs();
    initFaq();
    initCollectionSort();
    initProductPage();
    initHeroPresence();
    initChromePresence();
    initHubPresence();
    initPlatePresence();
    initProductPresence();
    initSearchPresence();
    initHeroCarousel();
    initHomeReveal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
