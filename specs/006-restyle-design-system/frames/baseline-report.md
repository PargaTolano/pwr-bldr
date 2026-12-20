# Visual check report

Generated 2026-12-19T07:41:10.952Z against http://pwr-web:5173. Geometry within 1 px; colour and type exact.
Targets: `apps/web/tests/visual/targets.json`. Accepted differences: `apps/web/tests/visual/accepted.json`.

| Section | Differences | Accepted | Status |
|---|---|---|---|
| Design System | 110 | 0 | ✗ |
| program-list | 8 | 0 | ✗ |
| program-list-mobile | 8 | 0 | ✗ |
| dialog-new-program | 15 | 0 | ✗ |
| dialog-new-program-units-open | 15 | 0 | ✗ |
| dialog-new-program-day-labels-open | 15 | 0 | ✗ |
| program-editor | 21 | 0 | ✗ |
| program-editor-mobile | 20 | 0 | ✗ |
| exercise-empty | 1 | 0 | ✗ |
| dialog-choose-exercise | 12 | 0 | ✗ |
| dialog-create-exercise | 14 | 0 | ✗ |
| dialog-exercise-details | 5 | 0 | ✗ |
| program-trainee | 17 | 0 | ✗ |
| program-trainee-mobile | 17 | 0 | ✗ |
| program-view-copy | 17 | 0 | ✗ |
| program-view-copy-mobile | 17 | 0 | ✗ |

## Design System

Screenshot: `components.app.png`

**Could not reach the drawn state:** locator.hover: Timeout 30000ms exceeded.

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| button.ghost | text-color | #0fbf9b | #f4f5f7 |  |
| button.ghost | icon-color | #0fbf9b | #f4f5f7 |  |
| icon-button.default | icon-color | #b4bbc4 | #f4f5f7 |  |
| icon-button.danger | icon-color | #b4bbc4 | #f4f5f7 |  |
| badge.completed | padding | [2,6,2,6] | [0,6,0,6] |  |
| badge.pending | width | 68 | 59.09 |  |
| badge.pending | padding | [2,6,2,6] | [0,6,0,6] |  |
| badge.missed | padding | [2,6,2,6] | [0,6,0,6] |  |
| badge.attempted | width | 90 | 91.97 |  |
| badge.attempted | padding | [2,6,2,6] | [0,6,0,6] |  |
| cell-input.error | border | {"color":"#e0505e","widths":[1,1,1,1]} | {"color":"#0f405e","widths":[1,1,1,1]} |  |
| cell-input.read-only | border | none | {"color":"#0f405e","widths":[1,1,1,1]} |  |
| menu-item.default | height | 32 | 28 |  |
| menu-item.default | padding | [0,8,0,8] | [6,8,6,8] |  |
| menu-item.default | font-size | 14 | 13 |  |
| menu-item.default | font-weight | 400 | 500 |  |
| menu-item.default | line-height | 20 | 16 |  |
| status-menu | height | 136 | 122 |  |
| status-menu | gap | 2 | 0 |  |
| status-menu | icon-color | #0fbf9b | #f4f5f7 |  |
| status-menu/heading | present | yes | missing |  |
| status-menu/item | height | 32 | 28 |  |
| status-menu/item | padding | [0,8,0,8] | [6,8,6,28] |  |
| status-menu/item | font-size | 14 | 13 |  |
| status-menu/item | font-weight | 400 | 500 |  |
| status-menu/item | line-height | 20 | 16 |  |
| status-menu/item | icon-color | #0fbf9b | #f4f5f7 |  |
| checkbox.checked | border | none | {"color":"#0f405e","widths":[1,1,1,1]} |  |
| checkbox.unchecked | background | transparent | #08151f |  |
| checkbox.unchecked | border | {"color":"#b4bbc4","widths":[1.5,1.5,1.5,1.5]} | {"color":"#0f405e","widths":[1,1,1,1]} |  |
| toggle.on | padding | [2,2,2,2] | [0,0,0,0] |  |
| toggle.on | border | none | {"color":"#0f405e","widths":[1,1,1,1]} |  |
| toggle.off | padding | [2,2,2,2] | [0,0,0,0] |  |
| text-field.default | height | 60 | 52 |  |
| text-field.default | gap | 8 | 0 |  |
| text-field.default/label | width | 37 | 320 |  |
| text-field.default/control | height | 36 | 32 |  |
| text-field.default/control | padding | [0,12,0,12] | [0,10,0,10] |  |
| select-field.default | height | 60 | 52 |  |
| select-field.default | gap | 8 | 0 |  |
| select-field.default/label | width | 66 | 240 |  |
| select-field.default/control | width | 240 | 167 |  |
| select-field.default/control | height | 36 | 32 |  |
| select-field.default/control | padding | [0,10,0,12] | [0,32,0,10] |  |
| select-field.default/control | gap | 8 | 0 |  |
| select-field.default/control | text-color | #b4bbc4 | #f4f5f7 |  |
| search-field.default | height | 40 | 32 |  |
| search-field.default | padding | [0,12,0,12] | [0,0,0,0] |  |
| search-field.default | gap | 8 | 0 |  |
| search-field.default | radius | [8,8,8,8] | [0,0,0,0] |  |
| search-field.default | background | #08151f | transparent |  |
| search-field.default | border | {"color":"#0f405e","widths":[1,1,1,1]} | none |  |
| chip.unselected | width | 60 | 38 |  |
| chip.unselected | height | 28 | 20 |  |
| chip.unselected | padding | [0,12,0,12] | [0,0,0,0] |  |
| chip.unselected | radius | ["full","full","full","full"] | [0,0,0,0] |  |
| chip.unselected | background | #08151f | transparent |  |
| chip.unselected | border | {"color":"#0f405e","widths":[1,1,1,1]} | none |  |
| chip.unselected | font-size | 12 | 14 |  |
| chip.unselected | line-height | 16 | 20 |  |
| chip.unselected | text-color | #b4bbc4 | #f4f5f7 |  |
| chip.selected | width | 76 | 38 |  |
| chip.selected | height | 28 | 36 |  |
| chip.selected | padding | [0,12,0,8] | [0,0,0,0] |  |
| chip.selected | gap | 4 | 0 |  |
| chip.selected | radius | ["full","full","full","full"] | [0,0,0,0] |  |
| chip.selected | background | #0fbf9b24 | transparent |  |
| chip.selected | border | {"color":"#0fbf9b","widths":[1,1,1,1]} | none |  |
| chip.selected | font-size | 12 | 14 |  |
| chip.selected | line-height | 16 | 20 |  |
| chip.selected | text-color | #0fbf9b | #f4f5f7 |  |
| chip.selected | icon-color | #0fbf9b | #f4f5f7 |  |
| filter | width | 322 | 306.81 |  |
| filter | height | 38 | 32 |  |
| filter | padding | [4,4,4,4] | [0,0,0,0] |  |
| filter | gap | 2 | 0 |  |
| filter | radius | [8,8,8,8] | [0,0,0,0] |  |
| filter | background | #08151f | transparent |  |
| filter | border | {"color":"#0f405e","widths":[1,1,1,1]} | none |  |
| filter.segment-selected | present | yes | missing |  |
| filter.segment | present | yes | missing |  |
| data-table | height | 222 | 158.5 |  |
| data-table | radius | [12,12,12,12] | [0,0,0,0] |  |
| data-table | background | #0a2233 | transparent |  |
| data-table | border | {"color":"#0f405e","widths":[1,1,1,1]} | none |  |
| data-table | font-size | 11 | 14 |  |
| data-table | line-height | 16 | 20 |  |
| data-table | text-color | #b4bbc4 | #f4f5f7 |  |
| data-table | letter-spacing | 0.44 | 0 |  |
| data-table | icon-color | #b4bbc4 | #f4f5f7 |  |
| data-table.header | width | 1174 | 1176 |  |
| data-table.header | padding | [0,8,0,8] | [0,0,0,0] |  |
| data-table.header | background | #08151f | transparent |  |
| data-table.header | border | none | {"color":"#0f405e","widths":[0,0,1,0]} |  |
| data-table.header | font-size | 11 | 14 |  |
| data-table.header | line-height | 16 | 20 |  |
| data-table.header | text-color | #b4bbc4 | #f4f5f7 |  |
| data-table.header | letter-spacing | 0.44 | 0 |  |
| data-table.row | width | 1174 | 1176 |  |
| data-table.row | height | 60 | 45 |  |
| data-table.row | padding | [0,8,0,8] | [0,0,0,0] |  |
| data-table.row | border | {"color":"#0f405e","widths":[1,0,0,0]} | {"color":"#0f405e","widths":[0,0,1,0]} |  |
| data-table.row | icon-color | #b4bbc4 | #f4f5f7 |  |
| day-type-pill | width | 85 | 82.28 |  |
| day-type-pill | padding | [2,8,2,8] | [0,6,0,6] |  |
| day-type-pill | background | #0f405e | #0c3046 |  |
| day-type-pill | text-color | #f4f5f7 | #b4bbc4 |  |
| cell-input.focus | border | {"color":"#0fbf9b","widths":[2,2,2,2]} | {"color":"#0f405e","widths":[1,1,1,1]} |  |
| cell-input.focus | shadow | false | true |  |

## program-list

Screenshot: `program-list.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| top-bar | present | yes | missing |  |
| main | present | yes | missing |  |
| page-header | present | yes | missing |  |
| toolbar | present | yes | missing |  |
| filter | present | yes | missing |  |
| search-field | present | yes | missing |  |
| data-table | present | yes | missing |  |
| data-table-row | present | yes | missing |  |

## program-list-mobile

Screenshot: `program-list-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| top-bar | present | yes | missing |  |
| main | present | yes | missing |  |
| page-header | present | yes | missing |  |
| toolbar | present | yes | missing |  |
| filter | present | yes | missing |  |
| search-field | present | yes | missing |  |
| data-table | present | yes | missing |  |
| data-table-row | present | yes | missing |  |

## dialog-new-program

Screenshot: `dialog-new-program.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | width | 540 | 560 |  |
| dialog | height | 307 | 339 |  |
| dialog | icon-color | #f4f5f7 | #b4bbc4 |  |
| dialog-header | width | 538 | 558 |  |
| dialog-header | height | 80 | 60 |  |
| dialog-header | padding | [20,16,16,24] | [20,48,16,24] |  |
| dialog-header | gap | 0 | 8 |  |
| dialog-header | icon | {"size":16,"color":"#f4f5f7"} | none |  |
| dialog-body | present | yes | missing |  |
| dialog-footer | y | 242 | 273 |  |
| dialog-footer | width | 538 | 558 |  |
| dialog-footer | radius | [0,0,11,11] | [0,0,12,12] |  |
| dialog-footer | border | none | {"color":"#0f405e","widths":[1,0,0,0]} |  |
| dialog-footer | text-color | #0fbf9b | #f4f5f7 |  |
| dialog-footer | icon | {"size":16,"color":"#06080a"} | none |  |

## dialog-new-program-units-open

Screenshot: `dialog-new-program-units-open.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | width | 540 | 560 |  |
| dialog | height | 307 | 339 |  |
| dialog | icon-color | #f4f5f7 | #b4bbc4 |  |
| dialog-header | width | 538 | 558 |  |
| dialog-header | height | 80 | 60 |  |
| dialog-header | padding | [20,16,16,24] | [20,48,16,24] |  |
| dialog-header | gap | 0 | 8 |  |
| dialog-header | icon | {"size":16,"color":"#f4f5f7"} | none |  |
| dialog-body | present | yes | missing |  |
| dialog-footer | y | 242 | 273 |  |
| dialog-footer | width | 538 | 558 |  |
| dialog-footer | radius | [0,0,11,11] | [0,0,12,12] |  |
| dialog-footer | border | none | {"color":"#0f405e","widths":[1,0,0,0]} |  |
| dialog-footer | text-color | #0fbf9b | #f4f5f7 |  |
| dialog-footer | icon | {"size":16,"color":"#06080a"} | none |  |

## dialog-new-program-day-labels-open

Screenshot: `dialog-new-program-day-labels-open.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | width | 540 | 560 |  |
| dialog | height | 307 | 339 |  |
| dialog | icon-color | #f4f5f7 | #b4bbc4 |  |
| dialog-header | width | 538 | 558 |  |
| dialog-header | height | 80 | 60 |  |
| dialog-header | padding | [20,16,16,24] | [20,48,16,24] |  |
| dialog-header | gap | 0 | 8 |  |
| dialog-header | icon | {"size":16,"color":"#f4f5f7"} | none |  |
| dialog-body | present | yes | missing |  |
| dialog-footer | y | 242 | 273 |  |
| dialog-footer | width | 538 | 558 |  |
| dialog-footer | radius | [0,0,11,11] | [0,0,12,12] |  |
| dialog-footer | border | none | {"color":"#0f405e","widths":[1,0,0,0]} |  |
| dialog-footer | text-color | #0fbf9b | #f4f5f7 |  |
| dialog-footer | icon | {"size":16,"color":"#06080a"} | none |  |

## program-editor

Screenshot: `program-editor.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| top-bar | present | yes | missing |  |
| main | present | yes | missing |  |
| program-header | present | yes | missing |  |
| one-rep-max-panel | present | yes | missing |  |
| one-rep-max-pill | present | yes | missing |  |
| week-card | present | yes | missing |  |
| week-header | present | yes | missing |  |
| day-card | present | yes | missing |  |
| day-header | present | yes | missing |  |
| block | present | yes | missing |  |
| block-header | present | yes | missing |  |
| exercise-card | present | yes | missing |  |
| exercise-header | present | yes | missing |  |
| set-table-header | present | yes | missing |  |
| set-row | present | yes | missing |  |
| failure-reason | present | yes | missing |  |
| coach-notes | present | yes | missing |  |
| block-footer | present | yes | missing |  |
| day-footer | present | yes | missing |  |
| status-menu | present | yes | missing |  |
| columns-menu | present | yes | missing |  |

## program-editor-mobile

Screenshot: `program-editor-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| top-bar | present | yes | missing |  |
| main | present | yes | missing |  |
| program-header | present | yes | missing |  |
| one-rep-max-panel | present | yes | missing |  |
| one-rep-max-pill | present | yes | missing |  |
| week-card | present | yes | missing |  |
| week-header | present | yes | missing |  |
| day-card | present | yes | missing |  |
| day-header | present | yes | missing |  |
| block | present | yes | missing |  |
| block-header | present | yes | missing |  |
| exercise-card | present | yes | missing |  |
| exercise-header | present | yes | missing |  |
| set-table-header | present | yes | missing |  |
| set-row | present | yes | missing |  |
| failure-reason | present | yes | missing |  |
| coach-notes | present | yes | missing |  |
| block-footer | present | yes | missing |  |
| day-footer | present | yes | missing |  |
| columns-menu | present | yes | missing |  |

## exercise-empty

**Could not reach the drawn state:** locator.scrollIntoViewIfNeeded: Timeout 8000ms exceeded.

## dialog-choose-exercise

Screenshot: `dialog-choose-exercise.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | height | 567 | 487 |  |
| dialog | icon-color | #f4f5f7 | #b4bbc4 |  |
| dialog-header | padding | [20,16,12,24] | [20,48,16,24] |  |
| dialog-header | gap | 0 | 8 |  |
| dialog-header | icon | {"size":16,"color":"#f4f5f7"} | none |  |
| dialog-footer | y | 502 | 421 |  |
| dialog-footer | gap | 12 | 8 |  |
| dialog-footer | radius | [0,0,0,0] | [0,0,12,12] |  |
| dialog-footer | border | none | {"color":"#0f405e","widths":[1,0,0,0]} |  |
| dialog-footer | icon | {"size":16,"color":"#f4f5f7"} | none |  |
| search-field | present | yes | missing |  |
| exercise-option | present | yes | missing |  |

## dialog-create-exercise

Screenshot: `dialog-create-exercise.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | height | 1097 | 487 |  |
| dialog | icon-color | #f4f5f7 | #b4bbc4 |  |
| dialog-header | height | 64 | 60 |  |
| dialog-header | padding | [20,16,16,24] | [20,48,16,24] |  |
| dialog-header | gap | 0 | 8 |  |
| dialog-header | icon | {"size":16,"color":"#f4f5f7"} | none |  |
| dialog-body | present | yes | missing |  |
| dialog-footer | y | 1032 | 421 |  |
| dialog-footer | radius | [0,0,0,0] | [0,0,12,12] |  |
| dialog-footer | border | none | {"color":"#0f405e","widths":[1,0,0,0]} |  |
| dialog-footer | font-size | 13 | 12 |  |
| dialog-footer | font-weight | 500 | 400 |  |
| dialog-footer | text-color | #0fbf9b | #b4bbc4 |  |
| dialog-footer | icon | {"size":16,"color":"#06080a"} | none |  |

## dialog-exercise-details

Screenshot: `dialog-exercise-details.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| dialog | height | 694 | 662.42 |  |
| dialog-header | height | 52 | 60 |  |
| dialog-header | padding | [20,16,4,24] | [20,48,16,24] |  |
| dialog-header | icon | {"size":16,"color":"#f4f5f7"} | none |  |
| dialog-body | present | yes | missing |  |

## program-trainee

Screenshot: `program-trainee.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| top-bar | present | yes | missing |  |
| main | present | yes | missing |  |
| program-header | present | yes | missing |  |
| one-rep-max-panel | present | yes | missing |  |
| one-rep-max-pill | present | yes | missing |  |
| week-card | present | yes | missing |  |
| week-header | present | yes | missing |  |
| day-card | present | yes | missing |  |
| day-header | present | yes | missing |  |
| block | present | yes | missing |  |
| block-header | present | yes | missing |  |
| exercise-card | present | yes | missing |  |
| exercise-header | present | yes | missing |  |
| set-table-header | present | yes | missing |  |
| set-row | present | yes | missing |  |
| failure-reason | present | yes | missing |  |
| coach-notes | present | yes | missing |  |

## program-trainee-mobile

Screenshot: `program-trainee-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| top-bar | present | yes | missing |  |
| main | present | yes | missing |  |
| program-header | present | yes | missing |  |
| one-rep-max-panel | present | yes | missing |  |
| one-rep-max-pill | present | yes | missing |  |
| week-card | present | yes | missing |  |
| week-header | present | yes | missing |  |
| day-card | present | yes | missing |  |
| day-header | present | yes | missing |  |
| block | present | yes | missing |  |
| block-header | present | yes | missing |  |
| exercise-card | present | yes | missing |  |
| exercise-header | present | yes | missing |  |
| set-table-header | present | yes | missing |  |
| set-row | present | yes | missing |  |
| failure-reason | present | yes | missing |  |
| coach-notes | present | yes | missing |  |

## program-view-copy

Screenshot: `program-view-copy.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| top-bar | present | yes | missing |  |
| main | present | yes | missing |  |
| program-header | present | yes | missing |  |
| one-rep-max-panel | present | yes | missing |  |
| one-rep-max-pill | present | yes | missing |  |
| week-card | present | yes | missing |  |
| week-header | present | yes | missing |  |
| day-card | present | yes | missing |  |
| day-header | present | yes | missing |  |
| block | present | yes | missing |  |
| block-header | present | yes | missing |  |
| exercise-card | present | yes | missing |  |
| exercise-header | present | yes | missing |  |
| set-table-header | present | yes | missing |  |
| set-row | present | yes | missing |  |
| failure-reason | present | yes | missing |  |
| coach-notes | present | yes | missing |  |

## program-view-copy-mobile

Screenshot: `program-view-copy-mobile.app.png`

| Slot | Property | Design | App | Accepted |
|---|---|---|---|---|
| top-bar | present | yes | missing |  |
| main | present | yes | missing |  |
| program-header | present | yes | missing |  |
| one-rep-max-panel | present | yes | missing |  |
| one-rep-max-pill | present | yes | missing |  |
| week-card | present | yes | missing |  |
| week-header | present | yes | missing |  |
| day-card | present | yes | missing |  |
| day-header | present | yes | missing |  |
| block | present | yes | missing |  |
| block-header | present | yes | missing |  |
| exercise-card | present | yes | missing |  |
| exercise-header | present | yes | missing |  |
| set-table-header | present | yes | missing |  |
| set-row | present | yes | missing |  |
| failure-reason | present | yes | missing |  |
| coach-notes | present | yes | missing |  |
