(() => {
  const REPO = 'e-c-centric/doxa-products';
  const LATEST_API = `https://api.github.com/repos/${REPO}/releases/latest`;

  function detectPlatform() {
    const uaData = navigator.userAgentData?.platform?.toLowerCase() || '';
    const platform = (navigator.platform || '').toLowerCase();
    const ua = (navigator.userAgent || '').toLowerCase();
    if (uaData.includes('mac') || platform.includes('mac') || ua.includes('macintosh')) {
      return 'macos';
    }
    if (uaData.includes('win') || platform.includes('win') || ua.includes('windows')) {
      return 'windows';
    }
    return 'unknown';
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return null;
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let idx = 0;
    while (value >= 1024 && idx < units.length - 1) {
      value /= 1024;
      idx += 1;
    }
    return `${value.toFixed(1)} ${units[idx]}`;
  }

  function activateTab(name) {
    document.querySelectorAll('.tab').forEach((btn) => {
      const match = btn.dataset.tab === name;
      btn.classList.toggle('active', match);
      btn.setAttribute('aria-selected', match ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.dataset.panel === name);
    });
  }

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  });

  const detected = detectPlatform();
  const calloutLabel = document.getElementById('os-detected-label');
  if (detected === 'windows') {
    document.getElementById('card-windows')?.classList.add('featured');
    document.getElementById('rec-windows')?.removeAttribute('hidden');
    if (calloutLabel) calloutLabel.textContent = 'Detected Windows — we highlighted the Windows 64-bit (.exe) installer below.';
    activateTab('windows');
  } else if (detected === 'macos') {
    document.getElementById('card-macos')?.classList.add('featured');
    document.getElementById('rec-macos')?.removeAttribute('hidden');
    if (calloutLabel) calloutLabel.textContent = 'Detected macOS — we highlighted the Universal (.pkg) installer below.';
    activateTab('macos');
  }

  async function hydrateLatestRelease() {
    try {
      const res = await fetch(LATEST_API, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) return;
      const release = await res.json();
      const assets = Array.isArray(release.assets) ? release.assets : [];

      const versionEl = document.getElementById('release-version');
      if (versionEl && release.tag_name) versionEl.textContent = release.tag_name;

      const dateEl = document.getElementById('release-date');
      if (dateEl && release.published_at) {
        const dt = new Date(release.published_at);
        if (!Number.isNaN(dt.getTime())) {
          dateEl.textContent = `Released ${dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}`;
        }
      }

      const winAsset = assets.find((a) => /\.exe$/i.test(a.name) && !/portable/i.test(a.name));
      const macAsset = assets.find((a) => /\.pkg$/i.test(a.name));
      const sumsAsset = assets.find((a) => /^SHA256SUMS\.txt$/i.test(a.name));

      if (winAsset) {
        document.getElementById('win-filename').textContent = winAsset.name;
        document.getElementById('guide-win-file').textContent = winAsset.name;
        document.getElementById('win-size').textContent = formatBytes(winAsset.size) || '—';
        document.getElementById('btn-dl-windows').href = winAsset.browser_download_url;
      }
      if (macAsset) {
        document.getElementById('mac-filename').textContent = macAsset.name;
        document.getElementById('guide-mac-file').textContent = macAsset.name;
        document.getElementById('mac-size').textContent = formatBytes(macAsset.size) || '—';
        document.getElementById('btn-dl-macos').href = macAsset.browser_download_url;
      }

      if (sumsAsset) {
        const sumsLink = document.getElementById('checksum-file-link');
        if (sumsLink) sumsLink.href = sumsAsset.browser_download_url;
        try {
          const sumRes = await fetch(sumsAsset.browser_download_url);
          if (sumRes.ok) {
            const text = await sumRes.text();
            const map = new Map();
            for (const line of text.split(/\r?\n/)) {
              const m = line.trim().match(/^([0-9a-f]{64})\s+\*?(.+)$/i);
              if (m) map.set(m[2].trim(), m[1].toLowerCase());
            }
            if (winAsset && map.has(winAsset.name)) {
              const el = document.getElementById('win-sha256');
              el.textContent = map.get(winAsset.name);
              el.title = map.get(winAsset.name);
            }
            if (macAsset && map.has(macAsset.name)) {
              const el = document.getElementById('mac-sha256');
              el.textContent = map.get(macAsset.name);
              el.title = map.get(macAsset.name);
            }
          }
        } catch (_) {
          // Cross-origin fetch of release asset URL may redirect; SHA256SUMS.txt link remains available.
        }
      }
    } catch (_) {
      // Fall back silently to baked-in latest/download URLs.
    }
  }

  hydrateLatestRelease();
})();
