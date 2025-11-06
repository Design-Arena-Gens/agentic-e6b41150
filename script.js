(function () {
  const $ = (sel) => document.querySelector(sel);
  const cityInput = $('#city');
  const button = $('#getWeather');
  const statusEl = $('#status');
  const card = $('#result');
  const tempEl = $('#temp');
  const humidityEl = $('#humidity');
  const rainEl = $('#rain');
  const adviceEl = $('#advice');
  const cityTimeEl = $('#cityTime');

  function setStatus(msg) {
    statusEl.textContent = msg || '';
  }

  function showCard() {
    card.classList.remove('hidden');
  }

  function hideCard() {
    card.classList.add('hidden');
  }

  function toTitleCase(str) {
    return (str || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function formatAdvice({ temperatureC, humidityPct, rainChancePct }) {
    const t = temperatureC;
    const h = humidityPct;
    const r = rainChancePct;

    if (r >= 60) return '???? ??? ????? ????? ?? ??????? ???? ???';
    if (t >= 38) return '???? ????? ??, ??? ?? ???? ?? ???? ???? ?????';
    if (t >= 32) return '????? ??????? ??, ????? ????? ????? ?? ???????? ?????';
    if (t <= 5) return '?????? ?? ??? ??, ??? ????? ????? ??????';
    if (t <= 12) return '???? ??, ?????/?????? ????? ???? ??????';
    if (h >= 75) return '??? ??????? ??, ???????? ?? ????? ????? ??????';
    return '???? ??????? ??? ??????? ?? ???????? ??? ???!';
  }

  async function fetchJson(url) {
    const res = await fetch(url, { headers: { 'accept': 'application/json' } });
    if (!res.ok) throw new Error('Network error');
    return res.json();
  }

  async function geocodeCity(name) {
    const q = encodeURIComponent(name.trim());
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${q}&count=1&language=hi&format=json`;
    const data = await fetchJson(url);
    const loc = data && data.results && data.results[0];
    if (!loc) throw new Error('??? ???? ????');
    return {
      name: loc.name,
      country: loc.country || '',
      latitude: loc.latitude,
      longitude: loc.longitude,
      timezone: loc.timezone || 'auto',
    };
  }

  async function getForecast(lat, lon, tz) {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      timezone: tz || 'auto',
      current: 'temperature_2m,relative_humidity_2m',
      daily: 'precipitation_probability_mean',
      hourly: 'precipitation_probability',
    });
    const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
    const data = await fetchJson(url);

    const temperatureC = data?.current?.temperature_2m;
    const humidityPct = data?.current?.relative_humidity_2m;

    let rainChancePct = null;
    if (Array.isArray(data?.daily?.precipitation_probability_mean) && data.daily.precipitation_probability_mean.length) {
      rainChancePct = data.daily.precipitation_probability_mean[0];
    } else if (Array.isArray(data?.hourly?.precipitation_probability) && data.hourly.precipitation_probability.length) {
      // Fallback: next 24h average
      const nowIndex = 0;
      const slice = data.hourly.precipitation_probability.slice(nowIndex, nowIndex + 24);
      rainChancePct = Math.round(slice.reduce((a, b) => a + (b || 0), 0) / Math.max(1, slice.length));
    }

    return { temperatureC, humidityPct, rainChancePct };
  }

  function renderWeather({ cityLabel, temperatureC, humidityPct, rainChancePct, tz }) {
    tempEl.textContent = typeof temperatureC === 'number' ? `${Math.round(temperatureC)}?C` : '?';
    humidityEl.textContent = typeof humidityPct === 'number' ? `${Math.round(humidityPct)}%` : '?';
    rainEl.textContent = typeof rainChancePct === 'number' ? `${Math.round(rainChancePct)}%` : '?';

    const now = new Date();
    try {
      const fmt = new Intl.DateTimeFormat('hi-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: tz || undefined });
      cityTimeEl.textContent = `${cityLabel} ? ${fmt.format(now)}`;
    } catch {
      cityTimeEl.textContent = cityLabel;
    }

    adviceEl.textContent = formatAdvice({ temperatureC, humidityPct, rainChancePct });
    showCard();
  }

  async function handleGetWeather() {
    hideCard();
    const q = (cityInput.value || '').trim();
    if (!q) {
      setStatus('????? ??? ?? ??? ???? ?????');
      return;
    }

    setStatus('??? ?? ??? ??...');
    button.disabled = true;

    try {
      const loc = await geocodeCity(q);
      const forecast = await getForecast(loc.latitude, loc.longitude, loc.timezone);
      const cityLabel = [toTitleCase(loc.name), loc.country].filter(Boolean).join(', ');
      renderWeather({ cityLabel, tz: loc.timezone, ...forecast });
      setStatus('');
    } catch (err) {
      setStatus('???? ?????, ???? ???? ????? ????? ?????? ?????? ?????');
      console.error(err);
    } finally {
      button.disabled = false;
    }
  }

  button.addEventListener('click', handleGetWeather);
  cityInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleGetWeather();
  });

  // Prefill example for convenience
  cityInput.placeholder = '??? ?? ??? ???? ???? (????: Varanasi, Pune, Delhi)';
})();
