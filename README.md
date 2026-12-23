# 日和英语

[在线学习](https://en.tabsix.com)　·　[日和日语](https://ja.tabsix.com)

按《新概念英语》四册课序编排的中文自学辅助站。四册分别设有 144、96、60 和 48 个学习单元。第一册的相邻单双课共用部分语法笔记，练习和进度按课分开。

- 在「单词」点喇叭听读，点英文看用法。用星号收藏，用对勾标记掌握。按 ⌘K 或 Ctrl+K 搜索四册。
- 「课文」提供配套双语听读与句型仿写。可开启音标、隐藏译文或盲听。设备合成语音和词典音标可能存在口音及多音词差异。点麦克风录下跟读，录音只在本页回放。
- 「我的教材」支持粘贴或导入分行双语 TXT、带时间戳的 LRC、录音和 PDF。带时间戳的字幕配合音频使用可逐句播放。材料只在当前页面临时使用，刷新后重新选择。
- 练习包括选词填空、听写、排序和翻译。闪卡和测验会记录掌握情况及错题，并按熟悉程度安排复习。
- 游客进度保存在当前浏览器。登录日和日语同一账号可在多台设备之间同步英语进度，英语与日语记录分开存放。在设置中可备份、合并进度文件。

本项目为独立制作的配套学习工具，与出版社无隶属关系。公开版本不含整册教材原文、扫描件、出版社录音和原版习题。请搭配正版教材使用。

## 致谢

课程目录参考 [NCE Study](https://github.com/mars-base/nce-study)，词目参考 [vocab-dicts](https://github.com/wenchenxi/vocab-dicts)。配套词条、语法笔记和仿写参考及改编自 [LiDuoMiao/new-concept-english](https://github.com/LiDuoMiao/new-concept-english/tree/master/notes)，见 [MIT 许可](notes.LICENSE.txt)。词义及读音补充自 [ECDICT](https://github.com/skywind3000/ECDICT) 和 [IPA Dictionary](https://github.com/open-dict-data/ipa-dict) 美式词典，见 [ECDICT 许可](ECDICT.LICENSE.txt) 和 [音标数据许可](IPA.LICENSE.txt)。登录组件使用 [Supabase Auth JS](auth-sdk.LICENSE.txt)。

静态站点可通过 HTTP 服务直接运行。线上版本由 GitHub Pages 从 main 分支根目录发布。前端仅使用 Supabase 可发布密钥，账号同步依赖独立的数据库权限策略及注册服务。

## 内容和构建

当前共 348 课，含 5,404 条分课词汇记录（含跨课重复）、2,790 组双语句子。每课先听配套创作的情景对话或主题短文，再练句型仿写。练习根据句子自动生成，选择题只按目标句判分。词义与注音为辅助学习资料，使用时建议结合语境查词典复核。

编辑课程数据 `course.js`、界面脚本、样式或 `page.template` 后，用 Node.js 执行 `node build.mjs` 生成首页及四册数据文件。每册首课内嵌在首页中。执行 `node build.mjs --offline` 会在仓库的上级目录额外生成独立 HTML 文件，离线版仅提供游客模式，语音依赖设备已安装的英语声音。
