## Main Features

### 1. Time, distance and power  metrics
- Time can be added as a column in excercises, time is measured in minutes and seconds.
- Power can be added as a column in excercises, measured in watts.
- Distance can be added as a column in excercises, this can be measured in either meters, yards, inches or feet.
- The unit of metrics can be modified in either view and edit mode since it will be view only, the units will be stored as metric system in the db and coverted based on selection in the frontend. Weight included, convertible between lbs and kg.

### 2. Status highlighting
- Status should add color highlight to the current row. 
- Completed adds a green hue #2EA043 to the text in the status select. 
- Attempted adds a blue hue #0969DA to the text in the status effect select.
- Background is unaffected by the status color too, just as a very light addition, 8% opacity.
- Pending should remain unaffected in both background color and text color.
- Succes Green #2EA043 and Info Blue #0969DA should be added as theme colors.
 
### 3. Notes
- Block notes in UI must be renamed to "Coach Notes" instead of "Notes".
- Every Set should be able to have notes, the ones displayed by "Attempted" sets are now just a justification for failure of set execution, add notes as a permanent trainee only editable column.

### 4. Weight rounding
- Weight rounding value might be selected by either the owner or trainee in both edit and view modes.
- Weight rounding options will be None, 1, 1.5, 2, 2.5, 5.
- If anything other than None is selected, Weight should be auto and derived from %1RM if present and apply rounding after %1RM calculation.
- Given %1RM is not present in a block, the rounding should be enforced on the weight whenever it's changed. 

### MUST not build this iteration (Non-Goals)
- Do not build aditional unspecified metrics.
- Do not build aditional statuses.
