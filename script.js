// audioFiles はここで一度だけ宣言
const audioFiles = [];

// 追加: 作成した audio 要素を管理する Map
const audioElements = new Map(); // key: file.id, value: { audio, handlers: {...} }

// DOM が準備できたら初期化
document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('container');
  const toggleFilenamesBtn = document.getElementById('toggleFilenames');
  const dropArea = document.getElementById('dropArea');
  const shuffleBtn = document.getElementById('shuffleBtn');

  // ブラウザによってはページ全体で dragover/drop を抑止しないと動かない
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());

  // --- ユーティリティ: 既存の audio を完全に停止して破棄する ---
  function cleanupExistingAudios() {
    // Stop + release every audio we've ever created
    audioElements.forEach((record, key) => {
      const a = record.audio;
      try {
        a.pause();
      } catch (e) {}
      try {
        // イベントリスナを外す（保存してあれば）
        if (record.handlers) {
          Object.entries(record.handlers).forEach(([evt, fn]) => {
            a.removeEventListener(evt, fn);
          });
        }
      } catch (e) {}
      try {
        // blob URL を切る & revoke
        const src = a.src || '';
        a.src = '';
        a.load();
        
      } catch (e) {}
      // DOM から削除（もし残っていれば）
      try { if (a.parentNode) a.parentNode.removeChild(a); } catch (_) {}
    });

    audioElements.clear();
  }

  function renderPlayers() {
    // まず既存の audio を完全停止・解放（これでゴースト再生防止）
    cleanupExistingAudios();

    // UI を空にする
    container.innerHTML = '';

    audioFiles.forEach((file, idx) => {
      const box = document.createElement('div');
      box.className = 'player-box';

      const label = document.createElement('label');
      label.textContent = `音源 ${idx + 1}`;

      const audio = document.createElement('audio');
      audio.preload = 'none';
      audio.src = file.src;
      audio.controls = false;

      // controls wrap
      const controlsWrap = document.createElement('div');
      controlsWrap.className = 'controls';

      // 再生/一時停止ボタン
      const playBtn = document.createElement('button');
      playBtn.textContent = '▶';
      playBtn.style.minWidth = '40px';
      playBtn.addEventListener('click', () => {
        // 他の再生を止める（現在 DOM 上の audio）
        document.querySelectorAll('audio').forEach(a => {
          if (a !== audio) {
            try { a.pause(); } catch (_) {}
          }
        });
        if (audio.paused) {
          audio.play();
          playBtn.textContent = '⏸';
        } else {
          audio.pause();
          playBtn.textContent = '▶';
        }
      });
      controlsWrap.appendChild(playBtn);

      // シークバー
      const seek = document.createElement('input');
      seek.type = 'range';
      seek.min = 0;
      seek.max = 1000;
      seek.value = 0;
      seek.style.width = '360px';
      seek.addEventListener('input', () => {
        if (audio.duration) {
          audio.currentTime = (seek.value / 1000) * audio.duration;
        }
      });
      controlsWrap.appendChild(seek);

      const timeupdateHandler = () => {
        if (audio.duration) seek.value = (audio.currentTime / audio.duration) * 1000;
      };
      audio.addEventListener('timeupdate', timeupdateHandler);

      // 音量スライダー
      const volume = document.createElement('input');
      volume.type = 'range';
      volume.min = 0;
      volume.max = 1;
      volume.step = 0.01;
      volume.value = 1;
      volume.style.width = '220px';
      volume.addEventListener('input', () => { audio.volume = volume.value; });
      controlsWrap.appendChild(volume);

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = file.id || `U${idx + 1}`;

      const filename = document.createElement('div');
      filename.className = 'filename hidden';
      filename.textContent = file.name || '';

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.flexDirection = 'column';
      right.style.alignItems = 'flex-start';
      right.appendChild(checkbox);
      right.appendChild(filename);

      box.appendChild(label);
      box.appendChild(controlsWrap);
      box.appendChild(right);

      // DOM に audio を追加（必要なら controls を付ける場所に）
      // audio を直接 box の中に入れておく（非表示でも良い）
      audio.style.display = 'none';
      box.appendChild(audio);

      container.appendChild(box);

      // audio 要素を管理 Map に登録（後で確実に破棄できるように）
      const fid = file.id || `U${idx + 1}`;
      audioElements.set(fid, {
        audio,
        handlers: {
          timeupdate: timeupdateHandler
          // 他のハンドラをここに保存しておけば removeEventListener できる
        },
      });
    });
  }

  renderPlayers();

  // ファイル名表示切替
  toggleFilenamesBtn.addEventListener('click', () => {
    document.querySelectorAll('.filename').forEach(el => el.classList.toggle('hidden'));
  });

  // ドラッグ＆ドロップ
  dropArea.addEventListener('dragenter', e => { e.preventDefault(); dropArea.style.background = '#f0f8ff'; });
  dropArea.addEventListener('dragover', e => { e.preventDefault(); dropArea.style.background = '#f0f8ff'; });
  dropArea.addEventListener('dragleave', e => { dropArea.style.background = ''; });

  dropArea.addEventListener('drop', e => {
    e.preventDefault();
    dropArea.style.background = '';

    const files = Array.from(e.dataTransfer.files || []);
    const allowed = ['mp3','m4a','aac','wav','ogg','m4b'];

    files.forEach(file => {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (!allowed.includes(ext)) return;
      const url = URL.createObjectURL(file);
      // ここで file.src に blob URL を保持する
      audioFiles.push({ id: `U${audioFiles.length + 1}`, src: url, name: file.name });
    });

    renderPlayers();
  });

  // ファイル選択でも追加可能
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.mp3,.m4a,.aac,.wav,.ogg,.m4b';
  fileInput.multiple = true;
  fileInput.style.display = 'none';
  document.body.appendChild(fileInput);

  dropArea.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const files = Array.from(fileInput.files || []);
    files.forEach(file => {
      const url = URL.createObjectURL(file);
      audioFiles.push({ id: `U${audioFiles.length + 1}`, src: url, name: file.name });
    });
    renderPlayers();
  });

  // シャッフル機能（Fisher–Yates）
  shuffleBtn.addEventListener('click', () => {
    // 1) まず既存の audio を完全停止・解放（これでゴースト音の可能性を潰す）
    cleanupExistingAudios();

    // 2) プレイボタン（⏸ → ▶）リセット（DOM 上に残っているボタンに対して）
    document.querySelectorAll('.player-box button').forEach(btn => {
      if (btn.textContent === '⏸') btn.textContent = '▶';
    });

    // 3) シャッフル本体
    for (let i = audioFiles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [audioFiles[i], audioFiles[j]] = [audioFiles[j], audioFiles[i]];
    }

    // 4) UI 再描画（ここで新しい audio 要素を作る）
    renderPlayers();
  });
});
