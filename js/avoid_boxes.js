// ========================================
// Avoid Boxes 게임 JavaScript 코드
// 떨어지는 상자를 피하는 2D 게임 - 스타일/이펙트 강화 버전
// ========================================

// ========================================
// Canvas 설정
// ========================================
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// ========================================
// 플레이어 설정
// ========================================
let player = {
  x: 180,          // 플레이어의 x 좌표 (가로 위치)
  y: 450,          // 플레이어의 y 좌표 (세로 위치, 화면 하단 근처)
  width: 40,       // 플레이어의 너비 (픽셀)
  height: 20,      // 플레이어의 높이 (픽셀)
  speed: 2       // 플레이어의 이동 속도 (픽셀/프레임)
};

// ========================================
// 게임 상태 관리 변수
// ========================================
let gameStarted = false;  // 게임 시작 여부 플래그
let obstacles = [];       // 떨어지는 장애물/아이템들을 저장하는 배열 (type 유무로 구분)
let particles = [];       // 파티클 이펙트 배열
let gameOver = false;     // 게임 종료 여부를 나타내는 플래그
let startTime = Date.now();  // 게임 시작 시간 (밀리초)
let elapsedTime = 0;      // 경과 시간 (초)
let frameCount = 0;       // 프레임 카운터 (스폰 주기 계산용)
let Invincible = false;   // 무적 상태 플래그

// 아이템/효과 관리 변수
let effectEndAt = 0;          // 효과 종료 시각(ms) - 무적/난이도 상승 공용
let obstacleSpeedBonus = 0;   // 장애물 속도 보너스(빨강 아이템 효과)

// 유틸 함수
function random(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function now() { return Date.now(); }
function rndf(min, max){ return Math.random() * (max - min) + min; }

// ========================================
// 키보드 입력 처리
// ========================================
// 현재 눌려있는 키들을 추적하는 객체
let keys = { ArrowLeft: false, ArrowRight: false };

// 키다운 이벤트 처리
document.addEventListener("keydown", function(event) {
  if(event.key === "ArrowLeft" || event.key === "ArrowRight") {
    keys[event.key] = true;
    event.preventDefault(); // 화살표 키로 스크롤 되는 것 방지
  }
});

// 키업 이벤트 처리
document.addEventListener("keyup", function(event) {
  if(event.key === "ArrowLeft" || event.key === "ArrowRight") {
    keys[event.key] = false;
    event.preventDefault();
  }
});

// ========================================
// 시작 화면 렌더링 함수
// ========================================
function drawStartScreen(){
  // 배경만 그려서 '정지된 타이틀 화면' 느낌을 낸다
  drawBackground();
}

// ========================================
// 플레이어 이동 함수
// ========================================
function movePlayer() {
  if (keys.ArrowLeft && player.x > 0) player.x -= player.speed;
  if (keys.ArrowRight && player.x < canvas.width - player.width) player.x += player.speed;
}

// ========================================
// 배경 그리기 함수 (그라디언트 + 미세한 그리드 패럴랙스)
// ========================================
function drawBackground() {
  // 상하 그라디언트
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, "#0e1230");
  grad.addColorStop(1, "#090b1e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 흐르는 얇은 라인(그리드 느낌)
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.strokeStyle = "#3b4379";
  ctx.lineWidth = 1;

  const offset = (now() / 30) % 20;
  for (let y = -20; y < canvas.height; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y + offset);
    ctx.lineTo(canvas.width, y + offset);
    ctx.stroke();
  }
  ctx.restore();
}

// ========================================
// 플레이어 그리기 함수
// ========================================
function drawPlayer() {
  // 무적이면 금색 테마로 표시 + 글로우
  ctx.save();
  ctx.shadowBlur = Invincible ? 12 : 8;
  ctx.shadowColor = Invincible ? "#ffd84a" : "rgba(152,162,255,.5)";
  ctx.fillStyle = Invincible ? "gold" : "#111827";
  ctx.strokeStyle = Invincible ? "#ffec9a" : "#98a2ff";
  ctx.lineWidth = 2;

  // 둥근 사각형
  const r = 6;
  roundRect(ctx, player.x, player.y, player.width, player.height, r);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// ========================================
// 시간 계산 함수 (아이템 효과 만료 관리 포함)
// ========================================
function itemTimer() {
  // 효과가 설정되어 있고 종료 시각을 지났다면 효과 해제
  if (effectEndAt && now() > effectEndAt) {
    Invincible = false;
    obstacleSpeedBonus = 0;
    effectEndAt = 0;
  }
}

// ========================================
// 시간/상태 표시 함수 (HUD)
// ========================================
function drawTime() {
  // 경과 시간 계산 (밀리초를 초로 변환)
  elapsedTime = ((Date.now() - startTime) / 1000).toFixed(1);

  // 글자 그림자 효과
  ctx.save();
  ctx.fillStyle = "#e8ebff";
  ctx.shadowColor = "rgba(152,162,255,.45)";
  ctx.shadowBlur = 12;
  ctx.font = "28px VT323, monospace";
  ctx.textAlign = "left";
  ctx.fillText(`시간: ${elapsedTime}초`, 12, 34);

  // 상태 아이콘(무적/난이도↑ 효과 잔여)
  if (effectEndAt){
    const left = Math.max(0, Math.ceil((effectEndAt - now())/1000));
    ctx.textAlign = "right";
    ctx.fillText(`효과: ${left}s`, canvas.width - 12, 34);
  }
  ctx.restore();
}

// ========================================
// 장애물 그리기 및 이동 함수
// ========================================
function drawObstacles() {
  // 모든 장애물을 순회하며 그리고 이동시킴
  obstacles.forEach(ob => {
    ctx.save();

    // 아이템이면 눈에 띄게 별도 렌더링
    if (ob.type !== undefined) {
      drawItem(ob);
    } else {
      // 일반 장애물: 라운드 사각형 + 은은한 그림자
      ctx.shadowBlur = 10;
      ctx.shadowColor = "rgba(255,255,255,.25)";
      ctx.fillStyle = ob.color;
      roundRect(ctx, ob.x, ob.y, ob.width, ob.height, 6);
      ctx.fill();
    }

    ctx.restore();

    // 빨강 아이템 효과(난이도 상승) 시 전체 낙하속도 보너스 적용
    ob.y += ob.speed + obstacleSpeedBonus; // 장애물을 아래로 이동 (y 좌표 증가)
  });
}

// ========================================
// 아이템 그리기 함수 (타입별 모양/이펙트)
// ========================================
function drawItem(ob) {
  // 기본 크기/센터 계산
  const cx = ob.x + ob.width / 2;
  const cy = ob.y + ob.height / 2;

  // 맥동 애니메이션 (시간 기반)
  const t = now() / 400;
  const pulse = 1 + 0.15 * Math.sin(t * 2 * Math.PI); // 0.85~1.15 범위
  const rot = (t % 1) * Math.PI * 2 * 0.35;           // 천천히 회전

  // 베이스 색상/스타일
  let fill = ob.color;
  let stroke = "#ffffff";
  let glow = ob.color;

  // 타입별 모양/크기
  ctx.save();
  ctx.lineWidth = 2;

  if (ob.type === -1) {
    // 빨강: ▲삼각형 (회전 살짝)
    const w = 32 * pulse;
    const h = 32 * pulse;
    drawGlow(ctx, glow, 14);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    withRotation(ctx, cx, cy, rot * 0.6, () => {
      drawTriangle(ctx, 0, 0, w, h);
      ctx.fill();
      ctx.stroke();
    });
  } else if (ob.type === 0) {
    // 골드: ●원 (강한 글로우)
    const r = 16 * pulse + 2;
    drawGlow(ctx, glow, 18);
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#ffec9a";
    drawCircle(ctx, cx, cy, r);
    ctx.fill();
    ctx.stroke();
  } else {
    // 파랑: ◆다이아몬드 (회전 강조)
    const w = 34 * pulse;
    const h = 34 * pulse;
    drawGlow(ctx, glow, 16);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    withRotation(ctx, cx, cy, rot, () => {
      drawDiamond(ctx, 0, 0, w, h);
      ctx.fill();
      ctx.stroke();
    });
  }

  ctx.restore();
}

// ========================================
// 아이템 전용 도우미 (모양/글로우/회전)
// ========================================
function drawGlow(c, color, blur) {
  c.shadowBlur = blur;
  c.shadowColor = color;
}

function withRotation(c, cx, cy, rad, drawFn) {
  c.save();
  c.translate(cx, cy);
  c.rotate(rad);
  drawFn();
  c.restore();
}

function drawCircle(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.closePath();
}

function drawTriangle(c, x, y, w, h) {
  c.beginPath();
  c.moveTo(x, y - h/2);         // 위 꼭짓점
  c.lineTo(x - w/2, y + h/2);   // 좌하
  c.lineTo(x + w/2, y + h/2);   // 우하
  c.closePath();
}

function drawDiamond(c, x, y, w, h) {
  c.beginPath();
  c.moveTo(x, y - h/2);         // 위
  c.lineTo(x + w/2, y);         // 우
  c.lineTo(x, y + h/2);         // 아래
  c.lineTo(x - w/2, y);         // 좌
  c.closePath();
}

// 랜덤 색상 추출(밝은 색상만)
function getRandomColor() {
  // RGB 초기 생성
  const r = Math.floor(Math.random() * 156) + 100;
  const g = Math.floor(Math.random() * 156) + 100;
  const b = Math.floor(Math.random() * 156) + 100;

  const average = (r + g + b) / 3;  // RGB 평균
  const maxDiff = Math.max(Math.abs(r-g), Math.abs(r-b), Math.abs(g-b));  // RGB 최대 차이
  
  if(average < 150 || maxDiff < 50) {
    return getRandomColor();
  }
  
  return `rgb(${r}, ${g}, ${b})`;
}

function getTypeColor(type) {
  // 색상 밝기 판별 (아이템은 고정 색)
  if(type == 1) return "#58a6ff";   // 파랑: 시간 -5초
  else if(type == -1) return "#ff5a5a";   // 빨강: 5초간 난이도↑
  else if(type == 0) return "#ffd84a";   // 골드: 5초간 무적
}

function object_type() {
  // 아이템 타입 확률 분포
  let ob_type = random(1,100);
  if (ob_type <= 33) return -1;      // 빨강
  else if (ob_type <= 60) return 0;  // 골드
  else return 1;                     // 파랑
}

// ========================================
// 새로운 장애물 생성 함수
// ========================================
function generateObstacle() {
  // 랜덤한 x 좌표 생성 (캔버스 너비 내에서, 장애물 크기를 고려)
  const x = Math.random() * (canvas.width - 40);

  obstacles.push({   // 새로운 장애물을 배열에 추가
    x: x,                           
    y: -20,                          
    width: 40,                        
    height: 20,                      
    speed: 1 + Math.random() * 2,   // 기본 속도
    color: getRandomColor(),        // 일반 장애물은 랜덤 밝은 색
    type: undefined                 // 일반 장애물은 type 없음
  });
}

// ========================================
// 새로운 아이템 생성 함수
// ========================================
function generateItem() {
  // 랜덤한 x 좌표 생성 (캔버스 너비 내에서, 장애물 크기를 고려)
  const x = Math.random() * (canvas.width - 40);
  let ob_type = object_type();

  obstacles.push({   // 새로운 아이템을 배열에 추가
    x: x,                           
    y: -20,                          
    width: 40,                        
    height: 20,                      
    speed: 2 + Math.random() * 2,
    type: ob_type,                  // 아이템 타입
    color: getTypeColor(ob_type)    // 타입별 고정 색상
  });
}

// ========================================
// 충돌 감지 함수 (AABB 충돌 검사 : Axis-Aligned Bounding Box (축에 정렬된 경계 상자))
// ========================================
// 두 사각형이 겹치는지 확인하는 함수
function checkCollision(rect1, rect2) {
  return rect1.x < rect2.x + rect2.width &&      // rect1의 왼쪽이 rect2의 오른쪽보다 왼쪽에 있고
         rect1.x + rect1.width > rect2.x &&      // rect1의 오른쪽이 rect2의 왼쪽보다 오른쪽에 있고
         rect1.y < rect2.y + rect2.height &&     // rect1의 위쪽이 rect2의 아래쪽보다 위에 있고
         rect1.y + rect1.height > rect2.y;       // rect1의 아래쪽이 rect2의 위쪽보다 아래에 있으면
  // 위 4가지 조건이 모두 참이면 두 사각형이 겹침 (충돌)
}

// ========================================
// 아이템 효과 적용 함수 + 파티클 스폰
// ========================================
function applyItemEffect(ob) {
  if (ob.type === -1) {
    // 빨강: 5초 동안 장애물 낙하 속도 +1 (난이도 상승)
    obstacleSpeedBonus = 1;
    effectEndAt = Math.max(effectEndAt, now() + 5000);
    spawnBurst(ob.x + ob.width/2, ob.y + ob.height/2, "#ff5a5a");
  } else if (ob.type === 0) {
    // 골드: 5초 무적
    Invincible = true;
    effectEndAt = Math.max(effectEndAt, now() + 5000);
    spawnBurst(ob.x + ob.width/2, ob.y + ob.height/2, "#ffd84a");
  } else if (ob.type === 1) {
    // 파랑: 즉시 시간 -5초 (startTime을 과거로 이동)
    startTime -= 5000;
    spawnBurst(ob.x + ob.width/2, ob.y + ob.height/2, "#58a6ff");
  }
}

// ========================================
// 파티클 이펙트 (아이템 획득/장애물 파괴)
// ========================================
function spawnBurst(x, y, color) {
  const n = 12;
  for (let i=0; i<n; i++){
    particles.push({
      x, y,
      vx: rndf(-2.2, 2.2),
      vy: rndf(-2.8, -0.5),
      life: rndf(300, 550), // ms
      born: now(),
      size: rndf(2, 4),
      color
    });
  }
}
function updateParticles(){
  const t = now();
  for (const p of particles){
    p.x += p.vx;
    p.vy += 0.06; // 중력 약간
    p.y += p.vy;
  }
  particles = particles.filter(p => t - p.born < p.life && p.y < canvas.height + 20);
}
function drawParticles(){
  ctx.save();
  for (const p of particles){
    const age = (now() - p.born);
    const k = Math.max(0, 1 - age / p.life);
    ctx.globalAlpha = k;
    ctx.fillStyle = p.color;
    roundRect(ctx, p.x, p.y, p.size, p.size, 2);
    ctx.fill();
  }
  ctx.restore();
}

// ========================================
// 둥근 사각형 도우미
// ========================================
function roundRect(c, x, y, w, h, r){
  c.beginPath();
  c.moveTo(x+r, y);
  c.arcTo(x+w, y, x+w, y+h, r);
  c.arcTo(x+w, y+h, x, y+h, r);
  c.arcTo(x, y+h, x, y, r);
  c.arcTo(x, y, x+w, y, r);
  c.closePath();
}

// ========================================
// 게임 메인 루프 (업데이트 함수)
// ========================================
function update() {
  // 시작 전 화면
  if (!gameStarted) { drawStartScreen(); requestAnimationFrame(update); return; }

  if (gameOver) {
    // 게임오버 화면 렌더링
    drawBackground();
    drawObstacles();
    drawParticles();
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "30px VT323, monospace";
    ctx.fillText(`Game Over! 생존 시간: ${elapsedTime}초`, canvas.width / 2, canvas.height / 2 - 6);
    ctx.font = "22px VT323, monospace";
    ctx.fillText(`Enter 키로 재시작`, canvas.width / 2, canvas.height / 2 + 26);
    requestAnimationFrame(update); // ← 게임오버 화면 유지 + 키 입력 대기
    return;  // 게임 루프 정지
  }

  // 이전 프레임의 그림을 모두 지움 (캔버스 전체를 투명하게)
  drawBackground();

  // 게임 요소 업데이트 및 그리기
  movePlayer();      // 플레이어 이동
  drawObstacles();   // 모든 장애물/아이템 그리기 및 이동
  updateParticles(); // 파티클 물리 업데이트
  drawParticles();   // 파티클 렌더링
  drawPlayer();      // 플레이어 그리기
  drawTime();        // 시간/HUD 표시
  itemTimer();       // 효과 만료 관리

  // 모든 장애물/아이템에 대해 플레이어와의 충돌 확인
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const ob = obstacles[i];

    if (checkCollision(player, ob)) {
      if (ob.type === undefined) {
        // 일반 장애물과 충돌
        if (!Invincible) {
          spawnBurst(player.x + player.width/2, player.y, "#ffffff");
          gameOver = true;  // 게임 종료 플래그 설정
          break;
        } else {
          // 무적일 때는 일반 장애물 제거 + 파티클
          spawnBurst(ob.x + ob.width/2, ob.y + ob.height/2, "#ccccff");
          obstacles.splice(i, 1);
        }
      } else {
        // 아이템과 충돌
        applyItemEffect(ob);             // 아이템 효과 적용
        obstacles.splice(i, 1);          // 아이템 제거
      }
    }
  }

  // 화면 밖으로 나간 장애물/아이템 제거 (y 좌표가 캔버스 높이보다 작은 것만 유지)
  obstacles = obstacles.filter(ob => ob.y < canvas.height + 40);

  // 프레임마다 카운터 1씩 증가
  frameCount++;

  // 30프레임(≈0.5초)마다 새로운 "일반 장애물" 생성
  if (frameCount % 60 === 0) generateObstacle();

  // 180프레임(≈3초)마다 새로운 "아이템" 생성
  if (frameCount % 180 === 0) generateItem();

  // requestAnimationFrame: 브라우저에게 다음 프레임에 update 함수 호출 요청
  requestAnimationFrame(update);
}

// ========================================
// 게임 시작 함수 (시작/재시작 공용 초기화)
// ========================================
function startGame(){
  // 상태 초기화
  obstacles = [];
  if (typeof particles !== "undefined") particles = []; // 파티클 쓴다면
  gameOver = false;
  gameStarted = true;     // ← 시작 플래그 on
  startTime = now();
  frameCount = 0;
  Invincible = false;
  obstacleSpeedBonus = 0;
  effectEndAt = 0;
  player.x = (canvas.width - player.width) / 2;

  // 시작 오버레이 숨기기(있을 때만)
  const ov = document.getElementById("startOverlay");
  if (ov) ov.classList.add("hidden");
}

// ========================================
// 시작/재시작(Enter/Space/클릭) 처리
// ========================================
document.addEventListener("keydown", (e) => {
  // 시작 전 → Enter/Space로 시작
  if (!gameStarted && (e.key === "Enter" || e.code === "Space")) {
    startGame();   // ← 시작/재시작 공용 초기화 함수
    return;
  }
  // 게임오버 → Enter로 재시작
  if (gameOver && e.key === "Enter") {
    startGame();
    return;
  }
});

// 캔버스 클릭으로 시작/재시작
canvas.addEventListener("click", () => {
  if (!gameStarted || gameOver) startGame();
});

// 시작 버튼으로 시작 (index.html에 #startBtn이 있을 때)
const startBtn = document.getElementById("startBtn");
if (startBtn) {
  startBtn.addEventListener("click", startGame);
}

// ========================================
// 게임 루프 시작
// ========================================
update();
