# 新概念英语 · 分课朗读

美音录音（`audio/`）及双语字幕依据 [NCE Study 的四册资料](https://github.com/mars-base/nce-study/tree/1da48bb60e01238fe35e949c5be5a8ae6b4536c9/books) 整理，原字幕文件标注由 iChochy 生成。

英音录音（`audio/uk/`）及原始时间点来自 [New Concept English 四册英音资料](https://github.com/17-year-old/New-Concept-English/tree/92e56086cdac6cf7af846e7103fcb580f52314bd)。根据两版共有的双语字幕，结合实际发音和停顿，分别整理了每课的播放时间点。英音时间轴存放于 [british.json](../british.json)，按相同课号和句序对应 [reading.json](../reading.json)。两套录音均为第三方整理，无法独立核实出版社母带版本。

两套录音各 276 段，共 552 段。保留课号、标题、听前提示及课文原声，仅去除尾部提示音、间奏和多余留白。第一册的录音文件以相邻单双课中的单数课编号，其余各册按课号编号。

录音、教材及相关内容的权利归各权利人所有。本站仅供学习使用，网站代码及[上游项目许可](../nce-study.LICENSE.txt)不授予第三方对教材和录音的再发布权。

## 逐词点读

词音从上面两套朗读中截取，保留说话人的录音。根据字幕、实际发音及停顿对齐单词，排除一部分过短、连读过紧或不确定的匹配，并抽听校正。优先使用同课录音，课文里只出现其他词形时不会直接当作词目原形使用。标题中的词也可能取自开场报读。网站将这些片段注明为课文原声，未采用独立的词汇专辑。

`audio/words/uk-1-001.mp3` 与 `audio/words/us-1-001.mp3` 分别表示第一册第一课英音和美音。每课独立，第一册的单双课单词分开。每个文件按本课词表顺序放置该口音可用的切片，词间留有短暂停顿。

[逐词索引](../wordclips.json)按册号、课号和词表顺序存储。每项包括词目、英音切片、美音切片、可选的原句参考。切片包含分课文件的起止位置（百分之一秒）、来源册号、课号、句号和课文文件的切点（毫秒）。句号 -1 表示开场标题，0 表示听前问题，1 及以上为正文的句序。空切片按课、词序和口音查询补充录音。可选原句参考仅用于回听上下文。

### 教材补充切片

补充索引标为 `nce` 的 39 条词音也取自上述英美课文。来源页逐条提供册号、课号、原词形、原文片段和对应音频的起止时间。其中 cliche 和 cliché 共用一段音频。截取可分离的复数词尾或动词词尾之前的部分，保留原句重音和连读。busman 英音取自第二册第 84 课的 Busmen，末音节弱读为 /mən/。第四册第 47 课的英美录音均读 maître d'hôtel，已据此校正字幕。这些片段适用教材授权范围。

### 合成语音

缺少合适真人录音的 14 条词音使用 OpenAI Sound 预先合成，并在单词页和播放器标为「AI 合成」或「教材＋合成」。其中 13 条为独立合成示范，按词剪裁、修整停顿和音量后转为 MP3。另 1 条是 busman 美音，首音节取自美音第二册第 84 课的 Busmen（15.200–15.636 秒），末音节 /mən/ 由 OpenAI Sound 生成。它的教材片段仍受教材授权范围限制。

[含合成语音的词表](../voice-synthetic.tsv)标明词目、口音、来源和处理方法，便于以后逐项替换成真人录音。合成示范可能与自然口语有差异。合成示范和教材切片均未标为开放许可。

## 开放词音

[分课录音来源页](https://en.tabsix.com/voices.html)列出每一种补充读音的署名、许可和原始文件信息。独立词音主要从维基词典英语版和法语版的英语词条选取，另含 Lingua Libre 等项目的读音，原文件由[维基共享资源](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia)托管。个别词条引用同音词、不同拼写或带冠词、to 的读音，详见各词的备注。剑桥词典仅提供外部查询链接。

本次补充了两条开放词音。

- [Peugeot 美音](https://commons.wikimedia.org/wiki/File:En-us-Peugeot_from_France_pronunciation_%28Voice_of_America%29.ogg)由美国之音的 Jim Tedder 朗读，原文件标注公有领域。已去除首尾静音、调整音量并转为 MP3。
- [coordinate 英音](https://commons.wikimedia.org/wiki/File:LL-Q1860_%28eng%29-Vealhurl-colour_coordinate_%28noun%29.wav)由 Lingua Libre 的 Vealhurl 朗读，取自名词短语 colour coordinate 的 0.454–1.290 秒，调整音量、淡入淡出并转为 MP3。片段沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。

### 开放语料库原句切片

| 来源与口音依据 | 录音与整理署名 | 使用条件 |
| --- | --- | --- |
| [OpenSLR 83](https://www.openslr.org/83/) 的英国各地区志愿者朗读，按分区压缩包及 line_index.csv 核对 | © 2018, 2019 Google, Inc. · Işın Demirşahin、Oddur Kjartansson、Alexander Gutkin、Clara Rivera，Open-source Multi-speaker Corpora of the English Accents in the British Isles | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [爱丁堡大学 CSTR VCTK 0.92](https://doi.org/10.7488/ds/2645)，按 speaker-info.txt 核对口音 | Junichi Yamagishi、Christophe Veaux、Kirsten MacDonald 及各文件所列说话人 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [LibriSpeech](https://www.openslr.org/12/)，按 SPEAKERS.TXT 编号关联 [LibriVox 朗读者自报的口音](https://wiki.librivox.org/index.php/Accents_Table) 或 [LibriTTS-R 说话人描述中的自动口音标签](https://huggingface.co/datasets/parler-tts/libritts-r-filtered-speaker-descriptions) | LibriSpeech © 2014 Vassil Panayotov 及各文件所列 LibriVox 朗读者 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [LJ Speech 1.1](https://keithito.com/LJ-Speech-Dataset/)，[美音语料说明](https://www.isca-archive.org/speechprosody_2020/suni20_speechprosody.pdf#page=2) | Linda Johnson 朗读，Keith Ito 整理 | 原项目标注公有领域 |
| [Mozilla Common Voice 17.0](https://huggingface.co/datasets/fsicoli/common_voice_17_0) 与 [22.0](https://huggingface.co/datasets/fsicoli/common_voice_22_0)，英语已验证录音及[另一份公开存档](https://huggingface.co/datasets/fixie-ai/common_voice_17_0/tree/main/en)，按志愿者自报口音筛选 | Mozilla Common Voice 英语志愿者，保留文件编号、原句及所在分卷或行号 | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| [Tatoeba](https://tatoeba.org/en/downloads)，按音频编号和朗读者公开口音说明核对 | 对应的原始贡献者，逐条署名 | 按各音频标注的 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 或 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

切片从已有语句中截取，用语音识别和文本对齐核对，再按音频停顿、词性和读音筛选。处理包括修整边界、短淡入淡出、调整电平和转为单声道 MP3。保留自然发音，个别切点、重读或地区口音可能与词典示范有差异。语料原句和教材原句来自不同录音。

Common Voice 的原句、口音标注来自公开语料，未保留志愿者个人标识。只采用通过语料库验证、明确标注对应口音的录音。英格兰、威尔士、苏格兰等英国地区归入英音，美国各地区归入美音。原句的用法可能与课内不同，例如同音专名和不同拼写，详情见词条备注。

LibriSpeech 的声音来自原始 LibriVox 真人朗读。标为「口音推定」的条目按读者编号关联公开语料的自动分类，并用已标注英美口音的语音样本对比音频特征，排除明显冲突者。分类可能有误。`accentMethod` 为 `inferred` 时，`accentTag` 保留语料中的标签。分类只用于选择音频，不参与生成或改变声音。

如截自复数、所有格或动词变化形式，`originalForm` 及备注标明原词形。每个真人片段取自同一个连续语段，未拼接其他录音。`context` 为原转录文本的局部摘录，部分语料已统一大小写和标点。

### 索引及许可

- [补充索引](../dictionary.json)中的 `files` 以共享资源页面编号或本站切片编号为键。`lessons` 按课号及从零开始的词序记录词目、英音 ID、美音 ID。一个 ID 可供多课使用。`ipa` 标注特定读音。
- 逐项保留原始文件信息、署名、来源、原录音 SHA-1 和许可链接。新切片另含 `collection`、`speaker`、`original`、`cut` 等字段。`cut` 是原文件内的起止毫秒数，`original` 是原始文件路径或网址。合成语音使用本地原始音轨代号，`trim` 标记移除的静音区间，`prefix` 标出合并的教材首音节。根据语料库名称及文件编号可追溯原句。
- `audio/dict/<ID>.mp3` 的标签也包含署名、来源和许可。开放录音按公有领域、CC0、CC BY 或 CC BY-SA 的对应条件提供。请按原许可保留署名、来源、修改说明和许可链接。要求相同方式共享的文件沿用相同许可。教材的使用限制不适用于这些单独列明的开放录音。
- [待补录清单](../voice-gaps.tsv)按册号、课号、单词和口音列出仍未覆盖的项目，含跨课重复。执行 `node build.mjs` 会核对词序、口音、来源、许可和切点格式，防止覆盖教材切片，并生成来源页和缺词表。
