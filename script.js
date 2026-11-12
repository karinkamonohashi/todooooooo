// --- 状態（State）を管理する変数 ---
let selectedStars = 3; // デフォルトは星3つ

// --- HTMLの要素を取得 ---
const starContainer = document.getElementById('starContainer');
const questInput = document.getElementById('questInput');
const addBtn = document.getElementById('addBtn');
const questList = document.getElementById('questList');

// --- 1. 星の選択UIを描画する関数 ---
function renderStars() {
  starContainer.innerHTML = ''; // 一旦中身を空にする
  for (let i = 1; i <= 5; i++) {
    const starSpan = document.createElement('span');
    starSpan.className = 'star';
    // 選ばれている数以下なら「★」、それより大きければ「☆」
    starSpan.textContent = i <= selectedStars ? '★' : '☆';
    
    // 星がクリックされた時の処理
    starSpan.addEventListener('click', () => {
      selectedStars = i;
      renderStars(); // 星の見た目を更新
    });

    starContainer.appendChild(starSpan);
  }
}

// --- 2. クエストをリストに追加する関数 ---
function addQuest() {
  const text = questInput.value.trim();
  if (text === '') return; // 空文字なら何もしない

  // 新しいリスト項目（li）を作成
  const li = document.createElement('li');
  li.className = 'quest-item';

  // 星の文字を作成（例：★★★☆☆）
  const starsText = '★'.repeat(selectedStars) + '☆'.repeat(5 - selectedStars);

  // liの中にテキストと星を入れる
  li.innerHTML = `
    <span>${text}</span>
    <span class="quest-stars">${starsText}</span>
  `;

  // クエストがクリックされたら完了状態（completedクラス）を切り替え
  li.addEventListener('click', () => {
    li.classList.toggle('completed');
  });

  // リストに追加して、入力欄と星をリセット
  questList.appendChild(li);
  questInput.value = '';
  selectedStars = 3; // デフォルトの星3に戻す
  renderStars();
}

// --- イベントの登録 ---
addBtn.addEventListener('click', addQuest);

// Enterキーでも追加できるようにする
questInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') addQuest();
});

// --- 最初の画面表示時に星を描画 ---
renderStars();