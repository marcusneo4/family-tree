/* Soon family: the garden behind the app.
   Watercolour plants drawn in code, swaying gently in the corners. Plain classic script, no libraries.
   Task 2 owns the plants; later tasks add the painted backdrop and the petals / fireflies. */
(function () {
    'use strict';

    var GREENS = ['#4F8A5E', '#6FA26B', '#9CC48A'];

    function pt(p0, p1, p2, t) {
        var u = 1 - t;
        return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]];
    }
    function r1(n) { return Math.round(n * 10) / 10; }
    function leaf(x, y, rx, ry, rot, fill, op) {
        return '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + r1(rot) + ' ' + r1(x) + ' ' + r1(y) + ')" fill="' + fill + '" opacity="' + (op || 0.72) + '"/>';
    }
    function stem(p0, p1, p2, w, col) {
        return '<path d="M' + p0 + ' Q' + p1 + ' ' + p2 + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" opacity="0.85"/>';
    }

    function willow() {
        var s = stem([2, 2], [40, -4], [98, 14], 3.2, '#7A5638');
        for (var k = 0; k < 6; k++) {
            var x = 14 + k * 14, y = 4 + k * 1.6, len = 50 + (k % 3) * 14, sway = (k % 2 ? 7 : -5);
            var p0 = [x, y], p1 = [x + sway, y + len * 0.5], p2 = [x + sway * 0.4, y + len];
            s += stem(p0, p1, p2, 1.2, GREENS[0]);
            for (var i = 1; i <= 7; i++) {
                var q = pt(p0, p1, p2, i / 7.5);
                s += leaf(q[0] + (i % 2 ? 2.2 : -2.2), q[1], 1.8, 4.4, (i % 2 ? 28 : -28), GREENS[i % 3], 0.7);
            }
        }
        return s;
    }
    function fern() {
        var s = '';
        for (var f = 0; f < 3; f++) {
            var p0 = [8 + f * 4, 148], p1 = [30 + f * 22, 60 - f * 10], p2 = [70 + f * 12, 20 + f * 20];
            s += stem(p0, p1, p2, 1.6, GREENS[0]);
            for (var i = 1; i <= 11; i++) {
                var t = i / 12, q = pt(p0, p1, p2, t), size = 7 * (1 - t * 0.55);
                s += leaf(q[0] - 4, q[1] + 1, 1.8, size, -60, GREENS[(i + f) % 3], 0.75);
                s += leaf(q[0] + 4, q[1] - 2, 1.8, size, 50, GREENS[(i + f + 1) % 3], 0.75);
            }
        }
        return s;
    }
    function foxglove() {
        var p0 = [60, 148], p1 = [52, 90], p2 = [58, 18], s = stem(p0, p1, p2, 2, GREENS[0]);
        for (var l = 0; l < 3; l++) s += leaf(40 + l * 14, 140 - l * 3, 4, 14, l * 40 - 60, GREENS[l], 0.8);
        for (var i = 0; i < 8; i++) {
            var q = pt(p0, p1, p2, 0.42 + i * 0.07), side = i % 2 ? 1 : -1, size = 9 - i * 0.6;
            s += leaf(q[0] + side * 6, q[1] + 4, size * 0.55, size, side * -18, i % 3 ? '#C77DBA' : '#E7A6D2', 0.8);
            s += leaf(q[0] + side * 6, q[1] + size * 0.7, 1.6, 2.2, 0, '#7B4A78', 0.7);
        }
        return s + leaf(58, 15, 3, 5, 0, '#E7A6D2', 0.85);
    }
    function bluebell() {
        var s = '';
        for (var k = 0; k < 3; k++) {
            var p0 = [30 + k * 16, 148], p1 = [34 + k * 18, 70 - k * 6], p2 = [60 + k * 14, 40 + k * 8];
            s += stem(p0, p1, p2, 1.4, GREENS[1]);
            for (var i = 0; i < 4; i++) {
                var q = pt(p0, p1, p2, 0.6 + i * 0.12);
                s += leaf(q[0] + 3, q[1] + 5, 3.6, 5.6, 14, i % 2 ? '#6D8FD8' : '#9AB2EA', 0.85);
            }
            s += leaf(24 + k * 16, 138, 3, 13, -20 + k * 20, GREENS[k], 0.8);
        }
        return s;
    }
    function rose() {
        var s = '';
        for (var l = 0; l < 7; l++) s += leaf(20 + l * 10, 128 - (l % 3) * 12, 5, 11, l * 26 - 70, GREENS[l % 3], 0.78);
        var blooms = [[40, 100, 11], [70, 112, 9], [56, 78, 8]];
        for (var b = 0; b < blooms.length; b++) {
            var c = blooms[b];
            s += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="#E88FA0" opacity="0.8"/>';
            s += '<circle cx="' + (c[0] + 1) + '" cy="' + (c[1] - 1) + '" r="' + c[2] * 0.62 + '" fill="#D85C6A" opacity="0.7"/>';
            s += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] * 0.28 + '" fill="#B8324A" opacity="0.7"/>';
        }
        return s;
    }

    var DRAW = { willow: willow, fern: fern, foxglove: foxglove, bluebell: bluebell, rose: rose };

    function sprigSvg(kind) {
        return '<svg viewBox="' + (kind === 'willow' ? '0 0 100 100' : '0 0 100 150') + '" preserveAspectRatio="xMidYMax meet" focusable="false" aria-hidden="true">' +
            '<g filter="url(#wc-edge)">' + DRAW[kind]() + '</g></svg>';
    }

    var SPECS = [
        { id: 'willow-tl', kind: 'willow', anchor: 'tl' },
        { id: 'willow-tr', kind: 'willow', anchor: 'tr' },
        { id: 'fern-bl', kind: 'fern', anchor: 'bl' },
        { id: 'foxglove-br', kind: 'foxglove', anchor: 'br' },
        { id: 'bluebell-bottom', kind: 'bluebell', anchor: 'bottom' },
        { id: 'rose-bottom', kind: 'rose', anchor: 'bottom' }
    ];
    var GARDEN_SPRIGS = SPECS.map(function (s) {
        return { id: s.id, kind: s.kind, anchor: s.anchor, svg: sprigSvg(s.kind) };
    });

    var FILTER = '<svg class="garden-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>' +
        '<filter id="wc-edge" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3" result="n"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="n" scale="4"/></filter></defs></svg>';

    /** Draws the sprigs into host. Returns how many it drew. */
    function renderPlants(host) {
        if (!host) return 0;
        var w = window.innerWidth || 390;
        var cap = w < 400 ? 6 : 8;
        var list = GARDEN_SPRIGS.filter(function (s) { return s.anchor !== 'bottom' || (w >= 900 && (window.innerHeight || 800) >= 500); }).slice(0, cap);
        var html = FILTER;
        list.forEach(function (s, i) {
            var dur = 6 + (i * 1.3) % 4;
            var deg = 1 + (i % 3) * 0.4;
            html += '<div class="sprig" data-kind="' + s.kind + '" data-anchor="' + s.anchor + '" data-id="' + s.id + '" style="--sway-dur:' +
                r1(dur) + 's;--sway-deg:' + r1(deg) + 'deg;--sway-delay:-' + r1(i * 1.7) + 's">' + s.svg + '</div>';
        });
        host.innerHTML = html;
        return list.length;
    }

    function setGardenPaused(paused) {
        var g = document.querySelector('.garden');
        if (g) g.classList.toggle('is-paused', !!paused);
    }

    var GARDEN_IMAGES = { portrait: 'garden/backdrop-portrait.webp', landscape: 'garden/backdrop-landscape.webp', tree: 'garden/tree-landscape.webp' };
    var PORTRAIT_Q = '(orientation: portrait) and (max-width: 899px)';

    /** Preloads the painting that fits this screen. Resolves true once it is showing, false (quietly) if it cannot load. */
    function loadBackdrop() {
        return new Promise(function (resolve) {
            var g = document.querySelector('.garden');
            if (!g || !window.Image) { resolve(false); return; }
            var url = window.matchMedia && window.matchMedia(PORTRAIT_Q).matches ? GARDEN_IMAGES.portrait : GARDEN_IMAGES.landscape;
            var img = new window.Image();
            img.onload = function () {
                g.style.setProperty('--garden-image', 'url("' + url + '")');
                g.classList.add('has-painting');
                resolve(true);
            };
            img.onerror = function () { resolve(false); };
            img.src = url;
        });
    }

    /** The wide landscape behind the tree. Quietly does nothing if the file is missing. */
    function loadTreeScenery() {
        var img = new window.Image();
        img.onload = function () { document.documentElement.style.setProperty('--tree-image', 'url("' + GARDEN_IMAGES.tree + '")'); };
        img.src = GARDEN_IMAGES.tree;
    }

    var PETAL_TINTS = ['#F0A9B5', '#F6C3A8', '#F7D6DC', '#E88FA0'];

    function reducedMotion() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

    function stopParticles() {
        var host = document.getElementById('gardenParticles');
        if (host) host.innerHTML = '';
    }

    /** Fixed count (8): each particle loops, so nothing is added or removed while the page is open. */
    function startParticles(kind) {
        var host = document.getElementById('gardenParticles');
        if (!host) return;
        stopParticles();
        if (reducedMotion() || (kind !== 'petals' && kind !== 'fireflies')) return;
        var html = '';
        if (kind === 'fireflies') {
            for (var f = 0; f < 8; f++) {
                html += '<span class="particle" data-kind="fireflies" style="--px:' + (8 + (f * 37) % 84) + '%;--py:' + (16 + (f * 23) % 70) + '%;--pd:' + (3 + (f * 5) % 4) + 's;--pdelay:-' + (f * 1.3).toFixed(1) + 's"></span>';
            }
            host.innerHTML = html;
            return;
        }
        for (var i = 0; i < 8; i++) {
            html += '<span class="particle" data-kind="petals" style="--px:' + (6 + i * 12) + '%;--ps:' + (8 + (i % 3) * 3) + 'px;--pd:' + (14 + (i * 7) % 7) +
                's;--pdelay:-' + (i * 2.3).toFixed(1) + 's;--pc:' + PETAL_TINTS[i % PETAL_TINTS.length] + '"></span>';
        }
        host.innerHTML = html;
    }

    function gardenIsDark() {
        var t = document.documentElement.dataset.theme;
        return t === 'dark' || (t !== 'light' && !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
    }

    var lastDark = null;
    /** Petals by day, fireflies by night. Safe to call as often as you like: it only swaps when the answer changes. */
    function gardenThemeChanged(isDark) {
        isDark = !!isDark;
        if (lastDark === isDark && document.querySelector('#gardenParticles .particle')) return;
        lastDark = isDark;
        startParticles(isDark ? 'fireflies' : 'petals');
    }

    function initGarden() {
        renderPlants(document.getElementById('gardenPlants'));
        setGardenPaused(document.hidden);
        gardenThemeChanged(gardenIsDark());
        if (window.matchMedia) {
            var dq = window.matchMedia('(prefers-color-scheme: dark)');
            var onScheme = function () { if (document.documentElement.dataset.theme === 'auto') gardenThemeChanged(gardenIsDark()); };
            if (dq.addEventListener) dq.addEventListener('change', onScheme); else if (dq.addListener) dq.addListener(onScheme);
        }
        document.addEventListener('visibilitychange', function () { setGardenPaused(document.hidden); });
        var start = function () {
            loadBackdrop();
            loadTreeScenery();
            if (window.matchMedia) {
                var mq = window.matchMedia(PORTRAIT_Q);
                if (mq.addEventListener) mq.addEventListener('change', loadBackdrop);
                else if (mq.addListener) mq.addListener(loadBackdrop);
            }
        };
        var resizeTimer = null;
        window.addEventListener('resize', function () {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(function () { renderPlants(document.getElementById('gardenPlants')); }, 250);
        });
        if (document.readyState === 'complete') start();
        else window.addEventListener('load', start);
    }

    window.sprigSvg = sprigSvg;
    window.GARDEN_SPRIGS = GARDEN_SPRIGS;
    window.renderPlants = renderPlants;
    window.setGardenPaused = setGardenPaused;
    window.GARDEN_IMAGES = GARDEN_IMAGES;
    window.loadBackdrop = loadBackdrop;
    window.gardenThemeChanged = gardenThemeChanged;
    window.startParticles = startParticles;
    window.stopParticles = stopParticles;
    window.initGarden = initGarden;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGarden);
    else initGarden();
})();
