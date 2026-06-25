# Pp_photo — 個人相簿 App

用 **React Native + Expo (SDK 56) + TypeScript** 打造、瀏覽體驗模仿 iPhone 內建「照片」App 的個人相簿。
照片存在 App 自己的獨立空間，**不會讀取系統相簿**。

## 功能
- 📂 **獨立空間**：照片只放在 App 自己的資料夾，不吃系統相簿。
  - 右上角「＋ 匯入」：從「檔案」App 選照片複製進來。
  - 或在「檔案」App →「我的 iPhone」→「Pp_photo」→ `Photos` 資料夾放入照片，回 App 下拉重新整理。
- 🖼 **像內建相簿的瀏覽**：左右滑動換照片（一次一張）、雙指縮放、雙擊放大、放大後平移、向下滑關閉、點一下隱藏/顯示工具列。
- ❤️ **最愛**：在大圖工具列點愛心；首頁可只看「最愛」。
- 🏷 **標籤**：為照片加上自訂標籤；首頁可依標籤篩選。
- 🚫 只瀏覽，**沒有**修圖/編輯功能（可從 App 移除照片，不影響系統相簿）。

## 技術重點
- 影像：`expo-image`（含 HEIC、快取）。
- 手勢/動畫：`react-native-gesture-handler` + `react-native-reanimated` v4（縮放分頁瀏覽器為自製，因 SDK 56 的 reanimated v4 與現成相簿套件不相容）。
- 檔案：`expo-file-system` 新版 API（`File` / `Directory` / `Paths`）。
  - `app.json` 已開啟 `enableFileSharing` 與 `supportsOpeningDocumentsInPlace`，App 的 `Documents` 夾才會出現在「檔案」App。
- 匯入：`expo-document-picker`。
- 標籤/最愛中繼資料：`@react-native-async-storage/async-storage`（不寫入系統相簿，也不碰原始檔）。

## 開發 / 執行（Windows 也可開發）
```powershell
cd C:\Users\pyon\Desktop\Pp_photo
npm install            # 第一次或換機時
npx expo start         # 啟動，手機用 Expo Go 掃 QR 測試
```
- iPhone 請先到 App Store 安裝 **Expo Go**，與電腦同一個 Wi‑Fi，掃描終端機的 QR 即可。
- 型別檢查：`npx tsc --noEmit`

## 打包成可獨立安裝的 iPhone App
Windows 沒有 iOS 模擬器，要做正式可安裝的 App 用 Expo 的雲端建置（EAS，需要 Apple 開發者帳號）：
```powershell
npm i -g eas-cli
eas login
eas build -p ios --profile preview
```

## 專案結構
```
App.tsx                      Providers（手勢 / SafeArea / 資料 Context）
src/types.ts                 型別
src/lib/photos.ts            掃描 / 匯入 / 刪除（expo-file-system 新 API）
src/lib/metadata.ts          標籤 / 最愛 儲存（AsyncStorage）
src/context/LibraryContext   全域狀態與操作
src/screens/LibraryScreen    縮圖網格、篩選、匯入
src/components/PhotoViewer   全螢幕分頁瀏覽器 + 工具列 + 下滑關閉
src/components/ZoomablePhoto 單張可縮放/平移的圖
src/components/TagEditor     標籤編輯
```
