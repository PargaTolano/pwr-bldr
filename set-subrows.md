## Main Features

### 1. User Authentication
- Users must be able to register and log in using an email address and password.
- Only users with an active session can view everything but the login and signup screens.
- Users can only manange their own programs or if coached, edit the editable fields on their coached programs.

### 2. Program list
- The system must display owned, coached, and trainees programs in a list that displays their basic info: name, trainee(if applyable), coach(if applyable), last update (date and time).

### 3. Program detail
- The system must display a table showing the current program showing blocks with table like structures, with a bottom section for notes for each block.
- Every block has a title, and might include an optional description.
- The user  may create new blocks in a program when having owner or coach permissions, with a add new block button that opens a dialog with a title and description field.
- When in creation/editing mode the table like structure can be added columns in which need specification for name and data type, might be either an excercise, weight (lbs or kg), percentage, RPE (1-10) with '@' prefix, RIR (integer non-negative).
- The excercise comes from an open db https://github.com/yuhonas/free-exercise-db, when clicked for extra details, you must show dialog with name, instructions and the images showing execution, list the equipment required below.
- The weight fields on creation will have optional bindings that allow them to calculate the working weight. For percetage of rm based programs use the formulas in @finegym/fitness-calc, for the rm use formulas from  https://github.com/liuyan-wjy/barbell-1rm-plate-kit.
- Every field in the block's table must be unique.
- Excercise is required always in every new row.
- Weight is required if using %1rm or RIR.
- A program can define 1rm for all excercises.
- RPE can be calculated with weight and reps using the 1rm, but can also de defined manually. In every excercise to execute.
- Training days are a bigger structure than blocks, can either be defined as a rest day or training day.
- Training days can contain multiple blocks, and they can be numbered or linked to weekdays in incremental order.
- Blocks can be deleted by user with owner or coach permissions.

### MUST not build this iteration (Non-Goals)
- No implementing hub publishing, sharing, coaching or user interaction with another user in the current iteration.

