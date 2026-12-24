# 恆定大陸 HOMEOSTASIA

生理學複習 RPG：用答題戰鬥推進劇情。三部曲、958 題，附解析、簡答卡、互動圖解與背景音樂。

## 開發

```
node build.js      # 產生 dist/index.html（線上版）、dist/恆定大陸.html（單檔版，內嵌音樂）
npm ci && node test.js   # 完整自動測試，約數分鐘
```

推到 `main` 後，GitHub Actions 會自動建置並發佈到 GitHub Pages。

## 內容說明

題目為複習用自編題，標註「國考」者取自公開考古題。內容僅供學習，請以課程講義與教科書為準。

## 音樂授權

曲子為原創，使用下列取樣，經剪接與混音：

- 鋼琴：[Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3)，Alexander Holm，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
- 大提琴：tonejs-instruments 取樣，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)
