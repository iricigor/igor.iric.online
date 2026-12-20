(function () {
    'use strict';

    var root = document.documentElement;
    var THEME_KEY = 'ii-theme';
    var LOOK_KEY = 'ii-look';
    var LOOKS = ['neu', 'clay', 'glass'];
    var DEFAULT_LOOK = 'clay';

    // Open-Meteo: free, no key; requires attribution (footer).
    var WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?latitude=50.0875&longitude=14.4213' +
        '&current=temperature_2m,weather_code,is_day&timezone=Europe%2FPrague';
    var WEATHER_REFRESH_MS = 30 * 60 * 1000;
    // Raw URL without a revision always serves the latest gist content.
    var MESSAGE_URL = 'https://gist.githubusercontent.com/iricigor/65d01d962a99bd4da356c5c47a3b570c/raw/gistfile1.txt';

    var storage = {
        get: function (key) {
            try { return window.localStorage.getItem(key); } catch (e) { return null; }
        },
        set: function (key, value) {
            try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
        }
    };

    var themeColor = document.querySelector('meta[name="theme-color"]');

    function syncThemeColor() {
        if (themeColor) {
            themeColor.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
        }
    }

    /* ---------- Theme: light / dark only ---------- */
    var themeSwitch = document.getElementById('theme-switch');

    function applyTheme(theme) {
        root.setAttribute('data-theme', theme);
        themeSwitch.setAttribute('aria-checked', String(theme === 'dark'));
        syncThemeColor();
    }

    themeSwitch.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        storage.set(THEME_KEY, next);
    });

    applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

    /* ---------- Surface style ---------- */
    var lookInputs = Array.prototype.slice.call(document.querySelectorAll('input[name="look"]'));

    function applyLook(look) {
        root.setAttribute('data-look', look);
        lookInputs.forEach(function (input) { input.checked = input.value === look; });
        syncThemeColor();
    }

    lookInputs.forEach(function (input) {
        input.addEventListener('change', function () {
            if (input.checked) {
                applyLook(input.value);
                storage.set(LOOK_KEY, input.value);
            }
        });
    });

    var initialLook = root.getAttribute('data-look');
    applyLook(LOOKS.indexOf(initialLook) >= 0 ? initialLook : DEFAULT_LOOK);

    /* ---------- Hamburger menu ---------- */
    var menu = document.getElementById('menu');
    var menuToggle = document.getElementById('menu-toggle');
    var menuPanel = document.getElementById('menu-panel');

    function isMenuOpen() {
        return !menuPanel.hidden;
    }

    function setMenu(open, restoreFocus) {
        menuPanel.hidden = !open;
        menuToggle.setAttribute('aria-expanded', String(open));
        menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');

        if (open) {
            var first = Array.prototype.slice
                .call(menuPanel.querySelectorAll('a[href], input[name="look"]:checked'))
                .filter(function (el) { return el.getClientRects().length > 0; })[0];
            if (first) { first.focus(); }
        } else if (restoreFocus) {
            menuToggle.focus();
        }
    }

    menuToggle.addEventListener('click', function () {
        setMenu(!isMenuOpen(), false);
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && isMenuOpen()) {
            setMenu(false, true);
        }
    });

    document.addEventListener('pointerdown', function (event) {
        if (isMenuOpen() && !menu.contains(event.target)) {
            setMenu(false, false);
        }
    });

    menu.addEventListener('focusout', function (event) {
        if (isMenuOpen() && event.relatedTarget && !menu.contains(event.relatedTarget)) {
            setMenu(false, false);
        }
    });

    menuPanel.addEventListener('click', function (event) {
        if (event.target.closest('a[href]')) {
            setMenu(false, false);
        }
    });

    /* ---------- Prague weather ---------- */
    var weather = document.getElementById('weather');
    var weatherIcon = document.getElementById('weather-icon');
    var weatherCondition = document.getElementById('weather-condition');
    var weatherTemperature = document.getElementById('weather-temperature');
    var lastWeatherLoad = 0;

    // WMO weather interpretation codes used by Open-Meteo.
    function describeWeather(code, isDay) {
        if (code === 0 || code === 1) {
            return { label: code === 0 ? 'Clear' : 'Mainly clear', icon: isDay ? 'i-sun' : 'i-moon' };
        }
        if (code === 2) { return { label: 'Partly cloudy', icon: isDay ? 'i-cloud-sun' : 'i-cloud-moon' }; }
        if (code === 3) { return { label: 'Cloudy', icon: 'i-cloud' }; }
        if (code === 45 || code === 48) { return { label: 'Fog', icon: 'i-fog' }; }
        if (code >= 51 && code <= 55) { return { label: 'Drizzle', icon: 'i-rain' }; }
        if (code === 56 || code === 57) { return { label: 'Freezing drizzle', icon: 'i-rain' }; }
        if (code >= 61 && code <= 65) { return { label: 'Rain', icon: 'i-rain' }; }
        if (code === 66 || code === 67) { return { label: 'Freezing rain', icon: 'i-rain' }; }
        if (code >= 71 && code <= 75) { return { label: 'Snow', icon: 'i-snow' }; }
        if (code === 77) { return { label: 'Snow grains', icon: 'i-snow' }; }
        if (code >= 80 && code <= 82) { return { label: 'Showers', icon: 'i-rain' }; }
        if (code === 85 || code === 86) { return { label: 'Snow showers', icon: 'i-snow' }; }
        if (code === 95) { return { label: 'Thunderstorm', icon: 'i-storm' }; }
        if (code === 96 || code === 99) { return { label: 'Thunderstorm with hail', icon: 'i-storm' }; }
        return null;
    }

    function fetchWithTimeout(url, timeoutMs) {
        if (typeof AbortController === 'undefined') {
            return fetch(url);
        }
        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, timeoutMs);
        return fetch(url, { signal: controller.signal }).finally(function () { clearTimeout(timer); });
    }

    function loadWeather() {
        lastWeatherLoad = Date.now();
        return fetchWithTimeout(WEATHER_URL, 8000)
            .then(function (response) {
                if (!response.ok) { throw new Error('Weather request failed: ' + response.status); }
                return response.json();
            })
            .then(function (data) {
                var current = data && data.current;
                var temperature = current && current.temperature_2m;
                var description = current && describeWeather(current.weather_code, current.is_day === 1);
                if (typeof temperature !== 'number' || !description) {
                    throw new Error('Unexpected weather response');
                }
                var degrees = Math.round(temperature);
                if (degrees === 0) { degrees = 0; } // avoid "-0"

                weatherIcon.setAttribute('href', '#' + description.icon);
                weatherCondition.textContent = description.label;
                weatherTemperature.textContent = degrees + '°';
                weather.title = 'Current weather in Prague: ' + description.label + ', ' + degrees + ' °C';
                weather.hidden = false;
            })
            .catch(function () {
                // Keep any previous reading; hide only if nothing was ever shown.
                if (!weatherTemperature.textContent) { weather.hidden = true; }
            });
    }

    loadWeather();
    setInterval(function () {
        if (!document.hidden) { loadWeather(); }
    }, WEATHER_REFRESH_MS);
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden && Date.now() - lastWeatherLoad > WEATHER_REFRESH_MS) { loadWeather(); }
    });

    /* ---------- Message from gist (hidden when the file is empty) ---------- */
    var announcement = document.getElementById('announcement');
    var announcementText = document.getElementById('announcement-text');

    fetchWithTimeout(MESSAGE_URL, 8000)
        .then(function (response) {
            if (!response.ok) { throw new Error('Message request failed: ' + response.status); }
            return response.text();
        })
        .then(function (text) {
            var message = text.trim();
            if (message) {
                announcementText.textContent = message;
                announcement.hidden = false;
            }
        })
        .catch(function () { /* no message */ });

    /* ---------- Footer year ---------- */
    var year = document.getElementById('year');
    if (year) { year.textContent = String(new Date().getFullYear()); }
})();
