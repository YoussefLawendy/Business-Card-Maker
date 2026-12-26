# Research (checked 2026-12-24)
| Need | Decision | Why / risk | Source |
|---|---|---|---|
| Host .NET | MonsterASP.NET free (owner's choice) | 256 MB RAM, 5 GB, EU only, no guarantees | https://www.monsterasp.net/ASP.NET-Freehosting/ |
| Host Python models | Vercel container (Beta) | Measured peak 729 MB, so not on Monster free; Hobby plan is non-commercial | https://vercel.com/docs/functions/runtimes/container |
| Read text | RapidOCR (PaddleOCR models, ONNX) now; add the Arabic PP-OCRv5 model | Current package reads Latin and Chinese only | https://huggingface.co/mxaln/docscanner-ocr |
| Field roles | Own model: character n-grams + position, logistic regression | Built in ml/; made-up lines plus labelled sample cards | - |
| Logo, icon, QR | D-FINE nano, fine-tuned | Apache-2.0; needs GPU and real cards | https://github.com/Peterande/D-FINE |
| Remove content | LaMa ONNX | CPU time unmeasured | https://huggingface.co/sapienkit/LaMa-ONNX |
| CMYK PDF | Spike PDFsharp against QuestPDF | PDFsharp has CMYK but no Arabic letter shaping; QuestPDF shapes Arabic, is free under USD 1M revenue, CMYK to be confirmed | https://www.pdfsharp.net/wiki/PDFsharpFAQ.ashx , https://questpdf.com/pricing.html |

## Field model, first run
Synthetic test with words not seen in training: 85.6% overall. Name, phone, email, web over 99% F1; address 93%; title 74%; other 54%; company 53%.
Two real card images: 11 of 13 lines right; both wrong lines were an address read as a title.

## Field model, with sample cards (2026-12-26)
53 template pictures, mostly filler text, labelled line by line in ml/cards.csv (not in git). 40 train, 13 held out; designs that look alike stay on one side.
Held-out cards: 95 of 115 lines right (82.6%), was 61 (53.0%). Names 11 of 13, was 4; company 13 of 15, was 3.
Made-up test: 83.6%, was 85.6%; Arabic lines 72.0%, was 73.3%; address F1 84%, was 93%.
These are not the 50 real cards of T003, so SC-005 is still open.

## Field model, second round (2026-12-26)
200 more pictures (054 to 253): 8 copies of earlier test pictures, 9 unusable and 4 alike to both sides left out. 139 added to training, 40 held out. Labelled from the read text, not the pictures.
All 53 held-out cards: 359 of 449 lines right (80.0%), was 336 (74.8%). First 13 cards: 103 of 115 (89.6%), was 95. New 40: 256 of 334 (76.6%), was 241.
Weakest: other 65%, company 70%, address 71% (was 76%). Real-card weight of 10 kept: 3, 10 and 30 scored 80.7%, 81.3% and 81.1% on training cards left out in turn.
Made-up test: 81.3%, was 83.6%; Arabic lines 63.8%, was 72.0%. No sample card is Arabic, so add Arabic cards before T016.
Still not the 50 real cards of T003, so SC-005 (90%) is still open.
