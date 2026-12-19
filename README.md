# 우리 언제 만나..? 🗓️

> Aiffel Agent 4기 MQ1 — 모임 날짜 조율 웹 서비스

---

## 1. 배포 URL

**https://meetup-server-485b.onrender.com**

> Render 무료 플랜 사용 중. 15분 이상 접속이 없으면 슬립 상태가 되어 첫 요청 시 30~60초 로딩이 발생할 수 있습니다.

---

## 2. APP 소개

로그인한 사용자가 후보 날짜를 올리면 참여자들이 가능한 날을 체크하고,
아바타와 인원 수가 한눈에 보이는 **모임 날짜 조율 웹 서비스**입니다.

### 핵심 흐름

```
주최자 로그인
  → 모임 생성 (달력에서 후보 날짜 클릭 + 전체 인원수 입력)
  → 8자리 코드 공유
  → 참여자 로그인 후 가능 날짜 체크
  → 날짜별 "N명 체크 / 전체 M명" + 아바타 목록 확인
  → 주최자 최종 날짜 확정
  → 전원 확정 화면 확인
```

### 기술 스택

| 영역 | 기술 |
|------|------|
| Frontend | HTML · CSS · Vanilla JS (프레임워크 없음) |
| Backend | Node.js · Express 5 |
| DB / Auth | Supabase (PostgreSQL + Auth) |
| 배포 | Render (Web Service) |

---

## 3. APP 사용 방법

### 회원가입 & 로그인

아이디(영문·숫자·밑줄 2~20자)와 비밀번호(6자 이상)로 가입합니다.
닉네임과 아바타(동물 이모지 20종)를 선택할 수 있습니다.

| 회원가입 | 로그인 |
|----------|--------|
| ![회원가입](docs/screenshots/12_register_pc.jpg) | ![로그인](docs/screenshots/04_login_pc.jpg) |

---

### 홈 화면

로그인 후 홈 화면에서 내가 만든 모임·참여한 모임 목록을 확인합니다.
확정된 모임 중 가장 가까운 날짜는 상단 배너에 표시됩니다.

| 홈 (PC) — 다가오는 모임 배너 | 홈 (모바일) |
|-------------------------------|-------------|
| ![홈 PC](docs/screenshots/01_home_upcoming_pc.png) | ![홈 모바일](docs/screenshots/05_home_mobile.jpg) |

---

### 모임 만들기

제목·전체 인원수를 입력하고 달력에서 후보 날짜를 클릭해 선택합니다.
생성 완료 후 발급된 **8자리 코드**를 참여자에게 공유하세요.

| 모임 만들기 (PC) | 날짜 선택 (모바일) |
|------------------|--------------------|
| ![모임만들기 모바일](docs/screenshots/06_create_mobile.jpg) | ![날짜선택 모바일](docs/screenshots/09_create_date_selected_mobile.jpg) |

---

### 투표

참여자가 코드를 입력해 모임에 들어오면, 후보 날짜 중 가능한 날을 체크합니다.
날짜마다 메모(최대 50자)를 남길 수 있습니다.

| 투표 화면 (PC) | 투표 후 집계 (PC) |
|----------------|-------------------|
| ![투표 PC](docs/screenshots/07_vote_pc.jpg) | ![집계 PC](docs/screenshots/10_vote_checked_pc.jpg) |

날짜별 집계에는 체크한 참여자의 아바타와 인원 수가 표시되고,
가장 많이 선택된 날짜에는 **👑 최다 선택** 배지가 나타납니다.

---

### 날짜 확정

주최자가 날짜를 확정하면 모임이 읽기 전용으로 전환됩니다.

![날짜 확정 PC](docs/screenshots/02_confirmed_pc.png)

확정 후 홈 화면 모임 목록에 **🎉 확정됨** 배지와 확정 날짜가 표시됩니다.

| 홈 — 확정됨 배지 (모바일) |
|---------------------------|
| ![홈 모바일 확정](docs/screenshots/08_home_after_vote_mobile.jpg) |

---

## 4. 폴더 구조

```
Aiffel_Agent4th_MQ1/
├── front/                  # 프론트엔드 (정적 파일)
│   ├── index.html          # 홈 화면 (내 모임 목록)
│   ├── login.html          # 로그인
│   ├── register.html       # 회원가입
│   ├── create.html         # 모임 만들기
│   ├── meeting.html        # 모임 상세 (투표 · 확정)
│   └── style.css           # 공용 스타일
│
├── back/                   # 백엔드 (Node.js · Express)
│   ├── server.js           # 엔트리포인트 · 정적 파일 서빙
│   ├── routes/
│   │   ├── auth.js         # 회원가입 · 로그인 API
│   │   └── meetings.js     # 모임 CRUD · 투표 · 확정 API
│   ├── middleware/
│   │   └── auth.js         # JWT 검증 미들웨어
│   ├── db/
│   │   └── supabase.js     # Supabase 클라이언트 (service role)
│   └── package.json
│
├── docs/
│   ├── 1_PRD.md            # 제품 요구사항 문서
│   ├── 2_기술스택.md
│   ├── 3_구현계획.md
│   ├── 4_진행현황.md
│   ├── retrospective.md    # 회고
│   └── screenshots/        # 스크린샷 12장
│
├── render.yaml             # Render 배포 설정
└── README.md
```
