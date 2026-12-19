# Visual check report

Generated 2026-12-19T16:39:47.682Z against http://pwr-web:5173. Geometry within 1 px; colour and type exact.
Targets: `apps/web/tests/visual/targets.json`. Accepted differences: `apps/web/tests/visual/accepted.json`.

| Section | Differences | Accepted | Status |
|---|---|---|---|
| Design System | 0 | 3 | ✓ |
| program-list | 7 | 1 | ✗ |
| program-list-mobile | 8 | 1 | ✗ |
| dialog-new-program | 10 | 0 | ✗ |
| dialog-new-program-units-open | 10 | 0 | ✗ |
| dialog-new-program-day-labels-open | 10 | 0 | ✗ |
| program-editor | 0 | 19 | ✓ |
| program-editor-mobile | 0 | 3 | ✓ |
| exercise-empty | 0 | 4 | ✓ |
| dialog-choose-exercise | 9 | 0 | ✗ |
| dialog-create-exercise | 13 | 0 | ✗ |
| dialog-exercise-details | 7 | 0 | ✗ |
| program-trainee | 0 | 0 | ✓ |
| program-trainee-mobile | 0 | 22 | ✓ |
| program-view-copy | 0 | 0 | ✓ |
| program-view-copy-mobile | 0 | 8 | ✓ |

## Design System

Screenshot: `components.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| badge.attempted | width | 90 | 91.53 (1 text runs) | #8 |
| filter | width | 322 | 326.81 (8 text runs) | #8 |
| filter.segment | width | 81 | 82.45 (2 text runs) | #8 |

## program-list

Screenshot: `program-list.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| main | height | 466 | 468.5 |  |
| page-header | present | yes | missing |  |
| toolbar | present | yes | missing |  |
| filter | width | 322 | 326.81 (8 text runs) | #8 |
| search-field | x | 1028 | 1052 |  |
| search-field | width | 280 | 256 |  |
| data-table | present | yes | missing |  |
| data-table-row | present | yes | missing |  |

## program-list-mobile

Screenshot: `program-list-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| main | height | 522 | 478.5 | #6 |
| page-header | present | yes | missing |  |
| toolbar | present | yes | missing |  |
| filter | y | 156 | 164 |  |
| filter | width | 358 | 326.81 |  |
| search-field | y | 206 | 214 |  |
| search-field | width | 358 | 256 |  |
| data-table | present | yes | missing |  |
| data-table-row | present | yes | missing |  |

## dialog-new-program

Screenshot: `dialog-new-program.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | width | 540 | 560 |  |
| dialog | height | 307 | 367 |  |
| dialog-header | width | 538 | 558 |  |
| dialog-header | height | 80 | 64 |  |
| dialog-body | y | 81 | 65 |  |
| dialog-body | width | 538 | 558 |  |
| dialog-body | height | 160 | 236 |  |
| dialog-footer | y | 242 | 302 |  |
| dialog-footer | width | 538 | 558 |  |
| dialog-footer | icon | {"size":16,"color":"#06080a"} | none |  |

## dialog-new-program-units-open

Screenshot: `dialog-new-program-units-open.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | width | 540 | 560 |  |
| dialog | height | 307 | 367 |  |
| dialog-header | width | 538 | 558 |  |
| dialog-header | height | 80 | 64 |  |
| dialog-body | y | 81 | 65 |  |
| dialog-body | width | 538 | 558 |  |
| dialog-body | height | 160 | 236 |  |
| dialog-footer | y | 242 | 302 |  |
| dialog-footer | width | 538 | 558 |  |
| dialog-footer | icon | {"size":16,"color":"#06080a"} | none |  |

## dialog-new-program-day-labels-open

Screenshot: `dialog-new-program-day-labels-open.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | width | 540 | 560 |  |
| dialog | height | 307 | 367 |  |
| dialog-header | width | 538 | 558 |  |
| dialog-header | height | 80 | 64 |  |
| dialog-body | y | 81 | 65 |  |
| dialog-body | width | 538 | 558 |  |
| dialog-body | height | 160 | 236 |  |
| dialog-footer | y | 242 | 302 |  |
| dialog-footer | width | 538 | 558 |  |
| dialog-footer | icon | {"size":16,"color":"#06080a"} | none |  |

## program-editor

Screenshot: `program-editor.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| main | height | 1592 | 1604 | #6 |
| one-rep-max-panel | height | 172 | 184 | #6 |
| week-card | y | 404 | 416 | #6 |
| week-header | y | 405 | 417 | #6 |
| day-card | y | 469 | 481 | #6 |
| day-header | y | 470 | 482 | #6 |
| block | y | 530 | 542 | #6 |
| block-header | y | 530 | 542 | #6 |
| exercise-card | y | 586 | 598 | #6 |
| exercise-header | y | 587 | 599 | #6 |
| set-table-header | y | 639 | 651 | #6 |
| set-row | y | 671 | 683 | #6 |
| failure-reason | y | 815 | 827 | #6 |
| coach-notes | y | 1132 | 1144 | #6 |
| block-footer | y | 1232 | 1244 | #6 |
| day-footer | y | 1344 | 1356 | #6 |
| status-menu | y | 755 | 753 | #6 |
| columns-menu | y | 572 | 570 | #6 |
| columns-menu | height | 371 | 431 | #3 |

## program-editor-mobile

Screenshot: `program-editor-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| set-table-header | width | 760 | 1056 | #10 |
| set-row | width | 760 | 1056 | #10 |
| failure-reason | width | 744 | 1040 | #10 |

## exercise-empty

Screenshot: `exercise-empty.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| exercise-card | width | 1116 | 1108 | #9 |
| exercise-header | width | 1114 | 1106 | #9 |
| set-table-header | width | 1114 | 1106 | #9 |
| set-row | width | 1114 | 1106 | #9 |

## dialog-choose-exercise

Screenshot: `dialog-choose-exercise.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | height | 567 | 499 |  |
| dialog-header | height | 60 | 64 |  |
| dialog-header | padding | [20,16,12,24] | [20,16,16,24] |  |
| dialog-footer | y | 502 | 434 |  |
| dialog-footer | gap | 12 | 8 |  |
| dialog-footer | radius | [0,0,0,0] | [0,0,11,11] |  |
| dialog-footer | icon | {"size":16,"color":"#f4f5f7"} | none |  |
| search-field | y | 61 | 65 |  |
| exercise-option | present | yes | missing |  |

## dialog-create-exercise

Screenshot: `dialog-create-exercise.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | height | 1097 | 499 |  |
| dialog-body | height | 966 | 368 |  |
| dialog-body | gap | 20 | 16 |  |
| dialog-body | font-size | 13 | 14 |  |
| dialog-body | font-weight | 500 | 400 |  |
| dialog-body | line-height | 16 | 20 |  |
| dialog-body | text-color | #f4f5f7 | #b4bbc4 |  |
| dialog-footer | y | 1032 | 434 |  |
| dialog-footer | radius | [0,0,0,0] | [0,0,11,11] |  |
| dialog-footer | font-size | 13 | 12 |  |
| dialog-footer | font-weight | 500 | 400 |  |
| dialog-footer | text-color | #0fbf9b | #b4bbc4 |  |
| dialog-footer | icon | {"size":16,"color":"#06080a"} | none |  |

## dialog-exercise-details

Screenshot: `dialog-exercise-details.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | height | 694 | 666.42 |  |
| dialog-header | height | 52 | 64 |  |
| dialog-header | padding | [20,16,4,24] | [20,16,16,24] |  |
| dialog-header | gap | 8 | 0 |  |
| dialog-body | y | 93 | 65 |  |
| dialog-body | gap | 20 | 16 |  |
| dialog-body | icon | {"size":16,"color":"#f4f5f7"} | none |  |

## program-trainee

Screenshot: `program-trainee.app.png`

No differences.

## program-trainee-mobile

Screenshot: `program-trainee-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| main | height | 1604 | 1544 | #6 |
| program-header | height | 144 | 96 | #1 |
| one-rep-max-panel | y | 240 | 192 | #1 |
| one-rep-max-pill | y | 289 | 241 | #1 |
| week-card | y | 618 | 570 | #1 |
| week-card | height | 932 | 920 | #6 |
| week-header | y | 619 | 571 | #1 |
| day-card | y | 683 | 635 | #1 |
| day-card | height | 858 | 846 | #6 |
| day-header | y | 684 | 636 | #1 |
| block | y | 744 | 696 | #1 |
| block | height | 720 | 708 | #6 |
| block-header | y | 744 | 696 | #1 |
| exercise-card | y | 800 | 752 | #1 |
| exercise-header | y | 801 | 753 | #1 |
| set-table-header | y | 865 | 817 | #1 |
| set-table-header | width | 760 | 984 | #10 |
| set-row | y | 897 | 849 | #1 |
| set-row | width | 760 | 984 | #10 |
| failure-reason | y | 1041 | 993 | #1 |
| failure-reason | width | 744 | 968 | #10 |
| coach-notes | y | 1360 | 1300 | #1 |

## program-view-copy

Screenshot: `program-view-copy.app.png`

No differences.

## program-view-copy-mobile

Screenshot: `program-view-copy-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| main | height | 1564 | 1552 | #6 |
| week-card | height | 892 | 880 | #6 |
| day-card | height | 818 | 806 | #6 |
| block | height | 680 | 668 | #6 |
| set-table-header | width | 760 | 984 | #10 |
| set-row | width | 760 | 984 | #10 |
| failure-reason | width | 744 | 968 | #10 |
| coach-notes | y | 1320 | 1308 | #6 |
