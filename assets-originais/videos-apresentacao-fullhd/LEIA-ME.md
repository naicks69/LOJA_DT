# Vídeos de apresentação em Full HD (1920×1080, 24 fps)

Recebidos em 2026-12-09 no arquivo `videos full hd-…zip`. Cópias byte a byte dos originais
(conferidas por MD5); só os caracteres especiais dos nomes, estragados pelo zip
(`#U00f3` = ó, `#U2026` = …), foram trocados por letras simples. Nada aqui é editado:
`scripts/montar-hero.mjs` apenas lê estes arquivos.

| Arquivo | Nome no zip | Conteúdo | Versão anterior (HD, WhatsApp) | MD5 |
|---|---|---|---|---|
| `9.mp4` | `9.mp4` (igual a `Criar_comercial_de_óculos_23f9de48_1080p (3).mp4`) | ICON laranja e tartaruga | `…15.57.38.mp4` | e2534cd268632dfee908e86bf99cf91b |
| `3.mp4` | `3.mp4` | Solar gatinho ICON preta, hastes douradas | — | f724d61de3736120bd0baa03c5acc426 |
| `6.mp4` | `6.mp4` | Solar gatinho ICON preta | — | 7e21cee70679b2e3935ddd11135b3bf8 |
| `2.mp4` | `2.mp4` | Solar gatinho rosa com hastes lilás | `…15.00.53.mp4` | f845890304ae41c14de3350158604d74 |
| `Criar_comercial_de_oculos_luxo_292692cc_1080p.mp4` | `Criar_comercial_de_#U00f3culos_luxo_292692cc_1080p.mp4` | Solar tartaruga com medalhão dourado | `…16.03.06.mp4` | b0c2ced8b6730d35a5e3d8cc34f90344 |
| `4.mp4` | `4.mp4` | Bordô com pingente de coração | `…16.08.07.mp4` | ab185e44a866da15d3a7aeb7bf2355c3 |
| `Eyewear_commercial_video_production_98d69e6d_1080p.mp4` | (mesmo nome) | Sem aro, hastes pretas | — | 87992eda62c14d04f39a417881d48bbd |
| `DTRACK_sports_eyewear_commercial_5ff1e781_1080p.mp4` | `DTRACK_sports_eyewear_commercial#U2026_5ff1e781_1080p.mp4` | Esportivo DTRACK vermelho, lente espelhada | — | 217c9540274950ca37c4cc1528162f95 |

Recebidos depois, no mesmo dia, como arquivos avulsos (nomes originais, sem alteração):

| Arquivo | Conteúdo | MD5 |
|---|---|---|
| `Eyewear_commercial_production_pr__7be67548_1080p.mp4` | Preta com hastes de corrente dourada | af1ec84d8996591cceb738b992bed1b2 |
| `Children_sunglasses_commercial_p__8d502d75_1080p.mp4` | Solar infantil azul-marinho com hastes amarelas | 404932d283ee2b7acbfaf0ac36a6030b |
| `Safety_eyewear_commercial_produc__f0c132d6_1080p.mp4` | Óculos de segurança transparente com hastes pretas | 7461411ffdf50e9231209b87227a2478 |

Recebidos em 2026-12-17 como arquivos avulsos (nomes originais, sem alteração):

| Arquivo | Conteúdo | MD5 |
|---|---|---|
| `Eyewear_commercial_video_production_a3757fab_1080p.mp4` | Solar tartaruga com ornamento dourado na haste (OZZY na lente) | fb95918f376ee7efab9fd7d64d15309e |
| `Eyewear_commercial_video_production_10d04396_1080p.mp4` | Armação VDT KIDS cinza translúcida com hastes laranja | ebe9912950857f993ccdb38c8e1baf72 |

Desde 2026-12-17, a pedido da DT Log, `2.mp4` (solar gatinho rosa com hastes lilás) saiu do filme da
primeira dobra e do interlúdio "Em movimento". O arquivo continua guardado aqui, sem alteração.
As duas peças acima entraram no filme da primeira dobra, e a VDT KIDS também ocupa o segundo cartão
do interlúdio "Em movimento" (versão gerada por `scripts/processar-videos.sh`, a partir de 2,05 s).

Ficaram fora do filme da primeira dobra (e não foram copiados):

- `1.mp4`: é o vídeo de exemplo com "GENTLE MONSTER" na haste — marca de terceiros.
- `ICON_eyewear_commercial_production_…` e `Luxury_eyewear_commercial_produc…`: fundo escuro.
  O filme passa de um trecho ao outro pelo cinza claro do estúdio e o menu do site é preto
  sobre o vídeo; num fundo escuro o menu some.
- Em `6.mp4`, o trecho de ≈ 8,4 s a 13,2 s mostra a haste com lente de câmera e botões
  ("óculos inteligentes"); não entra, para não atribuir à armação recursos que ela não tem.
- Em `DTRACK…`, os closes de 8 s a 12 s têm fundo escuro (mesmo motivo acima).
