# Energy Factory 3D (WebGL Deploy)

에너지 월드(`/games/energy-factory`)에서 액자식(`iframe`)으로 불러오는 Unity 6 WebGL 빌드입니다.

## GitHub Pages 배포 방법 (`https://yaim123.github.io/Energy-Factory-3D/`)

1. GitHub에서 새 공개 리포지토리 **`Energy-Factory-3D`** 를 생성합니다.
2. 이 폴더에서 아래 명령을 실행합니다:
   ```powershell
   git init
   git add .
   git commit -m "Deploy Energy Factory 3D WebGL"
   git branch -M main
   git remote add origin https://github.com/yaim123/Energy-Factory-3D.git
   git push -u origin main
   ```
3. GitHub 리포지토리 **Settings → Pages → Source: `Deploy from a branch` → `main` / `/ (root)`** 저장 후 1~2분 뒤 `https://yaim123.github.io/Energy-Factory-3D/` 가 활성화됩니다.
4. 활성화되면 에너지 월드의 **대결·협동 → 🏭 에너지 팩토리 3D** 페이지에서 자동으로 연결되며, 경기 종료 시 **협동 랭킹**에 점수가 즉시 등록됩니다.
