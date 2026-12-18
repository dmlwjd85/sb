# 학교 홍보 앱

[앱 열기](https://dmlwjd85.github.io/sb/)

학교 홍보 앱 전용 저장소입니다.

## 홍보자료 공통 실행 방식

모든 홍보자료는 설치한 앱을 열면 전체 화면으로 시작합니다. 새 전시도 공통 앱 매니페스트를 사용하고 `display`를 `fullscreen`으로 유지합니다. 빌드할 때 이 설정을 확인합니다.

전체 화면으로 실행된 앱에서는 설치와 전체 화면 버튼을 숨깁니다. 기기에서 독립 창으로 열리면 첫 터치로 전체 화면 전환을 시도합니다. 일반 브라우저에서는 기존 전체 화면 버튼을 사용합니다.

## 개발

Node.js 22 환경에서 다음 명령을 사용합니다.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

개발 경로는 /sb/입니다. 작업 브랜치에서 PR을 만들고 CI 통과 후 main에 머지하면 GitHub Actions가 GitHub Pages로 배포합니다.
