[日本語](README.md) · English

# Wafer Tumbler Explorer - How a key moves the wafers in a lock

![GitHub Repo stars](https://img.shields.io/github/stars/ipusiron/wafer-tumbler-explorer?style=social)
![GitHub forks](https://img.shields.io/github/forks/ipusiron/wafer-tumbler-explorer?style=social)
![GitHub last commit](https://img.shields.io/github/last-commit/ipusiron/wafer-tumbler-explorer)
![GitHub license](https://img.shields.io/github/license/ipusiron/wafer-tumbler-explorer)
[![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-blue?logo=github)](https://ipusiron.github.io/wafer-tumbler-explorer/?lang=en)

**Day135 - Generative AI Security Tools 200**

Wafer Tumbler Explorer is a simulator of how a wafer tumbler lock, the kind used on lockers and desks, works, shown by how a key moves its wafers.
Move the key in the diagram yourself to see why the right key lines up all five wafers inside the plug, and why the plug can then turn.
You can also compare keys with one cut too low or too high, insert a reversible key and a key cut on one edge per wafer upside down, look at the ends of the wafers through the keyway, and try a key with cuts you choose.
With a double-sided tension wrench and four picks (hook, half diamond, ball, diamond), you can also open the lock without a key, lining up the wafers one at a time or raking them.
You can also change one wafer of the lock to see whether the original key still opens it, and change how the lock and the key are made to count the key differs (how many locks of one design need different keys).

## 🏷️ About the name

In English, "disc tumbler" sometimes means this lock and sometimes means a different lock with rotating discs (a disc detainer lock, the subject of [Disc Detainer Explorer](https://ipusiron.github.io/disc-detainer-explorer/?lang=en)).
This tool uses "wafer tumbler," which refers only to flat tumblers that slide up and down.
In Japanese, the same lock is called a ディスクタンブラー錠 (disc tumbler lock), and the Japanese screen and README use that name; the parts are called 板 (wafer).

## 🌐 Live demo

👉 **[https://ipusiron.github.io/wafer-tumbler-explorer/?lang=en](https://ipusiron.github.io/wafer-tumbler-explorer/?lang=en)**

Use the tool directly in your browser.
For local use, open [index.html](index.html) in a browser and select EN.

## 📸 Screenshots

![The Open with a key tab with key B all the way in and all five wafers lined up](assets/en/screenshot1.png)

*Open with a key: with matching key B all the way in, both ends of all five wafers sit inside the plug. On the right is wafer 3 seen from the front.*

![The front view switched to the keyway](assets/en/screenshot3.png)

*With "Front view shows" set to Keyway, the ends of wafers can be seen through the keyway, both above and below.*

![The plug turned 90 degrees](assets/en/screenshot2.png)

*Turn the plug: the plug, the key, the wafers, and their springs turn 90° together.*

![The Open with tools tab with wafers 3 and 1 set and wafer 4 pinched](assets/en/screenshot6.png)

*Open with tools: with tension applied, lining up wafers 3 and 1 with the hook sets them, and wafer 4 is pinched next. With the hint on, the pinched wafer is marked, and the status text says whether the tip or the back of the pick pushes it.*

![The Open with tools tab with the diamond pick pressed against the lower edges of the windows](assets/en/screenshot7.png)

*Put the diamond pick in to the back, press it down, and draw it out: it rakes the lower edges of the windows and lines up the pinched wafer. In the front view on the right, the two legs of the tension wrench meet like “>” and the handle goes out sideways.*

![The Learn tab with the cards on the picks and the tension wrenches](assets/en/screenshot8.png)

*Learn: cards with drawings and tables on moving wafers one at a time with a hook, raking, the double ball and the snake rake, and the L-shaped and double-sided tension wrenches.*

![The Quiz tab with question 1 answered](assets/en/screenshot9.png)

*Quiz: choose an answer to see whether it is right and why. After a wrong answer, you can open the card with the answer.*

![The Compare keys tab with wafer 3 put in upside down, using a key cut on one edge per wafer](assets/en/screenshot4.png)

*Compare keys: with a key cut on one edge per wafer, putting just wafer 3 in upside down makes a lock that the original key does not open.*

![The Count key differs tab at 100,000 key differs, with each wafer either way up and a key cut on one edge per wafer](assets/en/screenshot5.png)

*Count key differs: when each wafer may stick out either way and the key can tell the sides apart, each wafer can be made in 10 ways, and there are 100,000 key differs.*

## ✨ Features

| Tab | What to do and learn |
|---|---|
| Open with a key | Insert keys A, B, and C and watch the wafers move up and down along the cuts. When all five line up, turn the plug 90° with a button. Change the kind of key and which way up it goes in, switch the front view to the keyway, and make your own key by changing the cuts |
| Open with tools | Apply tension with a double-sided tension wrench and move the wafers with four picks: the hook one at a time, the ball and the diamond by raking, and the half diamond either way. A pinched wafer is set when it is lined up, and when all five are set, turn the plug 90°. Try pulling a wafer in too far and pushing it back, turning the pick tip over, the force of the tension, and how the turning direction and the variation of the lock change the order of pinching. "Show wrench" hides the wrench in the front view |
| Compare keys | Change just one wafer of the lock (put it in upside down, or raise or lower its step) and compare, in two front views and the status text, whether the key for the original lock still opens it. See that the result of an upside-down wafer depends on the kind of key |
| Count key differs | Choose single- or double-sided, how the side each wafer sticks out is set, the kind of key, the number of steps, and the number of wafers, and count the key differs with a picture of the wafers and a multiplication |
| Learn | Read 30 cards with drawings and tables on how the lock is built, how it opens with tools (the order of pinching, setting, pulling in too far, and the shapes of the picks and the tension wrenches), key differs and the strength of the key, and the names and crime prevention in Japan. The last card leads to the tools of Day 133 and Day 134 |
| Quiz | Check the cards with 26 questions in four groups. After a wrong answer, “Read card” opens the card with the answer, and the button on the card brings you back to the question |

- Direct controls in the diagram: drag the key left and right; drag the pick up and down (the ball and the like: in to the back, pressed, and drawn out); select numbered circles 1 to 5 (on "Open with a key," to see that wafer from the front; on "Open with tools," to put the tip of the pick into that wafer's window)
- Few buttons: on "Open with a key," "Insert key / Pull key out" and "Turn the plug / Turn back". While something is moving, the button you pressed becomes "Stop"
- Status text: shows how many wafers are lined up, what has just happened, and which wafer and groove stop the plug, right below the diagram, with a one-sentence "Aha" note on why
- Front view shows: a switch above the diagram chooses between Wafer (the chosen wafer, its window, its spring, and the key's cross-section) and Keyway (the face of the lock with the ends of the wafers seen inside). Both views are drawn at the same scale, and the keyway view has a 2× close-up
- Two kinds of key: a reversible key (the one at first) and a key cut on one edge per wafer. "Insert it upside down" shows whether each still opens upside down
- Folded sections: the legend (colors and marks), the kind of key and which way up, the key position slider and speed (slow, normal, fast), and making your own key
- Japanese and English, light and dark themes
- Keyboard operation and support for the OS setting that reduces motion

## 📖 How to use

### Insert the matching key and turn it

1. Open the Open with a key tab. No key is selected at first, and the key cannot go in yet. Choose key B.
2. Drag the key in the diagram to the right, or press "Insert key."
3. The key stops when it is all the way in, and the status text reads "Wafers lined up: 5/5."
4. Press "Turn the plug." The plug, key, wafers, and springs turn to 90°, and "Unlocked" appears.
5. Press "Turn back," then press "Pull key out" or drag the key to the left.

The plug does not turn by itself when the key is all the way in.
The key cannot be pulled out while the plug is turned, so turn it back first.
On a wide screen, the side view and the front view are shown side by side.
On a narrow screen, choose between them with "Side | Front" above the diagram.
There, "Turn the plug" switches to the front view, and the side view returns after turning back.
The turn is shown only in the front view.
After the turn, the side view stays at the positions before turning, drawn pale, under the line "This view stays as it was before turning. See the front view for the turn."
Select a numbered circle in the diagram to switch to that wafer seen from the front.
Open "Key position and speed" for the key position slider, the speed, and "Start over."

### Compare keys that do not fit

Key A has a low cut at position 3, and key C a high one.
All the way in, key A cannot pull wafer 3 in far enough and leaves it in the upper groove; key C pulls it in too far and pushes it into the lower groove.
Either way, the plug cannot turn, even with the other four wafers lined up.
A wafer stopping the plug is marked with a red-brown ×.
With keys A and C, the cut that differs from the matching key is marked "Low" or "High" under it.
On narrow screens, a small drawing of the whole key appears in the lower left of the diagram.
The second line of each key button reads "Not tried yet" until you try that key.
All the way in, it changes to a result such as "Fits," "Low at 3," or "High at 3."
For a key cut on one edge per wafer inserted upside down, it reads "Not upside down."

Open "Make your own key" to set each of cuts 1 to 5 to a number from 1 to 5.
A larger number makes that cut higher, and it pulls the wafer in further.
The current shape of the key is shown above the numbers.
Changing a number moves the key back outside the lock.

### Change the kind of key and which way up

Open "Kind of key and which way up" to choose between two kinds of key.

| Key | How it is cut | Inserted upside down |
|---|---|---|
| Reversible key (at first) | The same five cuts on both the upper and the lower edge | Matching key B still lines up 5/5 and opens |
| Key cut on one edge per wafer | Cuts 1, 3, and 5 only on the lower edge; cuts 2 and 4 only on the upper edge | The wafers rest on uncut edges: 0/5, and it does not open |

Turn on "Insert it upside down" to insert the key the other way up.
Changing the kind or the way up moves the key back outside the lock.

### Look through the keyway

Set the "Front view shows" switch above the diagram to Keyway to see the face of the lock and its keyway.
If you see the ends of wafers inside the keyway, it is a wafer tumbler lock; if you see them both above and below, it is a double-sided one.
Wafers further back are drawn darker.
A key in the lock is drawn as its cross-section at the keyway, in pale gold.

### Open with tools

The Open with tools tab opens the lock without a key, with a tension wrench and a pick.
The lock is the same double-sided lock with five wafers as in Open with a key.
The tension wrench is a double-sided one, its end split in two.
"Tool" above the diagram chooses one of four picks.

| Pick | How it moves the wafers |
|---|---|
| Hook | Select a numbered circle and move one wafer at a time (the steps below) |
| Half diamond | One at a time as the hook, or, drawn in from outside the lock and out again, it rakes the edges on the side of its peak; turn the tip over to rake the other edges. Pressed toward the other edges, the status text says to turn the tip over |
| Ball, diamond | Rake: ① put it in to the back, ② press it up or down, ③ draw it out. How hard it is pressed (past the red line: firm) and "Tension" by the wrench (Light, Heavy) change the result. On a narrow screen, a small scale of how hard also shows by the pick while it is pressed |

If a stroke does not reach the far wafers and moves none, the status text says "The pick did not reach wafer N."

With the hook, the steps are:

1. Turn on "Apply tension." The two short legs of the magenta tension wrench rest on the upper and lower ends of the keyway, the plug turns a little, and one wafer gets pinched against the side of its groove.
2. Select a numbered circle in the diagram. The tip of the pick goes into the window of that wafer.
3. Drag the pick up or down to push an edge of the window and move the wafer. Wafers 1, 3, and 5 line up when moved down, and 2 and 4 when moved up.
4. Line up both ends of the pinched wafer exactly on the purple dashed shear lines, and that wafer is set. The next wafer gets pinched.
5. When all five are set, "Turn the plug" turns the plug to 90°, and "Unlocked" appears.

When the pinched wafer is lined up, both its ends rest on the ledges of the housing (its inner surface), and it is set.
A wafer that is set does not go back when the pick lets go, and the pick cannot move it.
A wafer that is not pinched follows the pick, and its spring pushes it back when you let go.
The same happens when no tension is applied.
A wafer tried and found not pinched gets a gray check on its numbered circle.
The checks go when a wafer is set, when the tension comes off, when the tool, the direction, or the variation changes, or with "Start over."
The wafers of this model are single pieces with no saw teeth, so there is no false set (getting caught partway and looking as if it were set); serrated wafers are covered on a card in Learn.

Moving the pinched wafer past the middle pulls it in too far.
Its other end goes into the groove on the opposite side, is pinched against the side of that groove, and is marked with a red-brown ×.
Pushing on with the pick right after a wafer lines up also pulls it in too far.
Push it back with the other edge of the window, and it is set at the middle.
Taking the tension off sends every wafer, whether it was set or pulled in too far, back into its groove.

"Tip: Up | Down" by the pick turns the tip of the hook up or down (down at first).
Moved the way the tip points, the tip pushes the edge of the window; moved the other way, the back of the pick does.
Either way, the wafer moves the same.
Turning the pick over makes it stop pushing; wafers that are set or pulled in too far remain as they are.

Open "Order of pinching (direction and variation)" to choose the turning direction (clockwise or counterclockwise, seen from the keyway) and the variation of the lock (Example 1 or 2).
The room around each wafer differs slightly from wafer to wafer, as no part is made perfectly, and with tension the wafer with the least room in the turning direction is pinched first.
Another example is another lock with different variation, so the order of pinching changes too.
Changing the direction or the example of variation sends every wafer that was set back.

| Variation | Clockwise (at first) | Counterclockwise |
|---|---|---|
| Example 1 (at first) | Wafers 3 → 1 → 4 → 2 → 5 | Wafers 5 → 2 → 4 → 1 → 3 |
| Example 2 | Wafers 4 → 2 → 3 → 5 → 1 | Wafers 1 → 5 → 3 → 2 → 4 |

This order comes from teaching values (the slot offsets), not from measuring a real lock.
The values of the order are a rule of this teaching model, simplified so that turning the other way reverses the order exactly (in a real lock it may not).

Turn on the "Hint" switch (off at first) to mark the pinched wafer with a red-brown arrow.
The status text then names the wafer to move next and whether the tip or the back of the pick pushes it, as the pick points now.
With the hint off, the status text does not say which wafer is pinched.

"Turn the plug" cannot be used until all five wafers are set, and "All five wafers must be set to turn the plug." appears below it.
While the plug moves, the button becomes "Stop."
When "Turn back" brings the plug back where it started, the tension comes off too, and all five wafers go back into their grooves.
"Start over" takes the pick out of the lock and takes the tension off.
It also sets the pick tip (down), the turning direction (clockwise), and the variation (Example 1) back to how they were at first.

On a wide screen, the side view and the front view are shown side by side.
On a narrow screen, choose between them with "Side | Front" above the diagram.
The front view shows the wafer chosen with a numbered circle (wafer 3 at first).
It draws the slot offsets and the small turn of the plug much larger than they really are, and the "Zoom" box at the lower right enlarges the end of the wafer and its groove.
In the front view, the two legs of the tension wrench meet in one point outside the keyway, like “>” (“<” for counterclockwise), and the handle goes out sideways from that point.
Switch off "Show wrench" at the upper right to hide the wrench in the front view.
With a keyboard, select a numbered circle and press the up and down arrow keys to move the wafer half a step at a time.

### Change one wafer of the lock and compare

The Compare keys tab works the other way round from Open with a key: it changes just one wafer of the lock and shows whether the original key still opens it.
The lock is the same double-sided lock with five wafers and five steps as in Open with a key, and the key for the original lock is all the way in.

1. Under "Kind of key," choose the reversible key or the key cut on one edge per wafer.
2. Under "Wafer to change," choose a wafer from 1 to 5.
3. Press "Put it in upside down," "Lower the step," or "Raise the step."
4. Compare the chosen wafer from the front in the two diagrams, "Original lock" and "Changed lock." Above each diagram, the side that wafer sticks out on and its step are shown (for example, "up, height 2").
5. The status text below shows how many wafers line up with the original key, and why. "Back to the original lock" undoes the change.

| Change | Reversible key | Key cut on one edge per wafer |
|---|---|---|
| Put the wafer in upside down | The same cuts are on both edges, so the key meets the upside-down wafer at the same height and the original key opens it (5/5) | The cut for that wafer is on one edge only, so the upside-down wafer rests on an uncut edge and the lock does not open (4/5) |
| Raise or lower the step | That wafer does not line up, and the lock does not open | That wafer does not line up, and the lock does not open |

Only one wafer can be changed at a time.
Choosing another number puts the earlier wafer back as it was, and the status text says so.
Choosing the other kind of key keeps the wafer upside down, so both kinds can be compared on the same lock; the status text then starts with "The kind of key is changed; wafer N is still upside down."
From 360 to 599 px wide, the two diagrams side by side are cut to the housing and drawn larger, without the names of the parts.
If one wafer differs, the lock opens only with another key: it is a key differ.

### Count the key differs

The box at the top of the Count key differs tab defines the terms.

- Key differ: the difference between locks that open only with different keys, because the cuts are in a different order. Each different way of building the lock counts as one
- Number of key differs: how many key differs one design of lock can be built with. The more there are, the less likely it is that another lock happens to open with the same key

Choose how the lock and the key are made with the buttons for "Lock," "Side the wafers stick out," and "Kind of key," and the boxes for "Steps" (2 to 5) and "Wafers" (3 to 6).
Open "The three choices and key differs" below the buttons to read about the three choices.
They affect the number of key differs as follows.

| Choice | Options | Effect on the number of key differs |
|---|---|---|
| Lock | Single-sided / Double-sided | On a single-sided lock, every wafer sticks out into the upper groove, and the side is not a choice |
| Side the wafers stick out | Take turns / Either way, per wafer | On a double-sided lock, whether each wafer sticks out into the upper or the lower groove. Taking turns gives one way; choosing per wafer gives two, upper and lower |
| Kind of key | Reversible key / Cut on one edge per wafer | A key cut on one edge per wafer tells the sides apart by which edge the cut is on, so the side is a key differ too. A reversible key has the same cuts on both edges, so the side is not a key differ |

Ways for one wafer = the number of steps × (2, only when the side can be chosen and the key can tell it), and the number of key differs is that, multiplied once for each wafer.
With the first choices (double-sided, take turns, reversible key, 5 steps, 5 wafers), each wafer can be made in 5 ways, giving 5 × 5 × 5 × 5 × 5 = 3,125.
Choose "Either way, per wafer" and the key cut on one edge per wafer, and each wafer can be made in 2 × 5 = 10 ways, giving 10 × 10 × 10 × 10 × 10 = 100,000.
With the same steps and wafers, putting wafers in either way up makes 32 times as many key differs.
With "Either way, per wafer" and the reversible key, the same key opens both ways up, so the count goes back to 3,125.

The picture shows, for each wafer, a wafer that sticks out into the upper groove (blue) and one that sticks out into the lower groove (orange), with ticks for the heights the window can have (the steps).
A side this lock does not use is pale, and when a reversible key opens both sides with the same key, the two are joined by "=".
Below the picture are the multiplication and the number of key differs; the status text explains why.

These numbers are counted with the rules of this model (a simple double-sided lock whose wafers read the edges of the blade).
They are not figures from any product; how many key differs a real product has depends on how its maker sets it up.

### Display and keyboard

Use "EN" ("JA" on the English screen) at the top right to switch the language, and the moon and sun icon to switch the theme.
Press "?" to open the help.
Close it with × or by pressing the dimmed area around it.
Press Tab to move to the next control, and press buttons with Enter or Space.

| Target | Keys |
|---|---|
| Row of tabs | Left and right arrows go to the next tab; Home and End go to either end |
| Key in the diagram | Left and right arrows move it 5% at a time; Home and End move it to either end |
| Numbered circles (Open with a key) | Enter or Space shows that wafer from the front |
| Numbered circles (Open with tools) | Enter or Space puts the tip of the pick into that wafer's window; up and down arrows move the wafer half a step |
| The pick in the diagram (ball, diamond, half diamond) | Up and down arrows rake once, lightly; with Shift, firmly (the half diamond only on the side of its peak) |
| "Show wrench" | Space or Enter switches it |
| Keys A, B, C; "Side \| Front"; kind of key; "Tip: Up | Down"; the choices in "Compare keys" and "Count key differs" | Left and right arrows move to the next choice |
| "Front view shows," "Insert it upside down," "Apply tension," and "Hint" switches | Space switches them |
| Help | Esc closes it |

## 🎯 Use cases

Uses unique to this tool

- Show a mechanism that needs every condition: in class, compare key A with key B; the difference between 4/5 and 5/5 shows that one wafer out of line stops everything. It can serve as an example of AND conditions in authentication, but it does not measure how well a lock resists attack.
- See a check that fails both below and above the target: people learning about conditions in programs can compare key A (wafer 3 left 1 into the upper groove) with key C (wafer 3 pushed 1 into the lower groove) and follow a check that passes only at exactly the right value, not at "this value or more."
- Compare a design that depends on orientation with one that does not: people who design tools or screens can see that a key cut on one edge per wafer gives 0/5 upside down while a reversible key gives 5/5, and explain how symmetry lets a user ignore which way up. It does not describe how real keys are cut or any product's specification.
- Infer the inside from the outside: as observation practice, set the front view to Keyway and recognize a double-sided lock from the ends of wafers above and below. The picture shows this model; it does not guarantee the shape of real keyways or how reliable such identification is.
- Count combinations: people learning math can use "Count key differs" to confirm that five positions with five heights give 5×5×5×5×5 = 3,125, and that when wafers can go in either way up and the key can tell the sides apart, it becomes 10×10×10×10×10 = 100,000. It is an example of the multiplication rule and of how the count changes when there are more choices. This is how the model counts; it is not a measure of a real lock's security.
- Show the weakness of checking one part at a time: in "Open with tools," see that with tension the wafers get pinched one at a time, so the lock opens by lining them up one by one, without getting all five right at once. It is an example for thinking about how much easier it is when each part can be checked on its own than when the whole must be guessed at once. The order of pinching uses teaching values and does not show how easy a real lock is to open.
- Show that one difference means another key: in "Compare keys," put just one wafer in upside down and compare a key cut on one edge per wafer, which does not open it, with a reversible key, which does. Within this model, it shows a trade-off between convenience (inserting the key either way up) and how many key differs can be built.

It can also show the inside of a lock at a study session, explain locker and desk keys at home, or review the part names from the reference book with moving diagrams.
Next to [Pin Tumbler Explorer](https://ipusiron.github.io/pin-tumbler-explorer/?lang=en), it shows the difference between lining up the break between two pins at the shear line and fitting both ends of a single wafer inside the plug.
[Disc Detainer Explorer](https://ipusiron.github.io/disc-detainer-explorer/?lang=en) has a similar name but works differently: its discs rotate, while these wafers slide up and down.

## 🔬 Teaching model and limits

This is a fictional lock with five wafers.
Values have no units and do not match the dimensions or cut numbers of any product.
"Count key differs" also changes the number of steps (2 to 5) and wafers (3 to 6), and counts with the same rules.
The display ends when the plug turns; it does not show a door or drawer opening.
The only tools in "Open with tools" are four picks (hook, half diamond, ball, diamond) and a double-sided tension wrench that rests on the upper and lower ends of the keyway.
It does not cover how hard to push, what the tools feel like, or added security parts such as sidebars.

### Wafers and cut heights

| Item | Value |
|---|---|
| Number and order of wafers | Five; from the entrance: up, down, up, down, up (1, 3, 5 stick out upward; 2, 4 downward) |
| Plug radius | `12` (two shear lines, above and below) |
| Wafer length | `24` (the same as the plug diameter) |
| Window positions (1 to 5) | `[3, 5, 2, 4, 3]` |
| How far a wafer sticks out with no key | `2` (where the spring stops it) |
| Groove depth in the housing | `4` (one groove above and one below) |
| Turn | `90°` |

A wafer that sticks out upward rests on the lower edge of the key, and one that sticks out downward on its upper edge.
The key pulls each wafer in against its spring; how far the wafer sticks out is `min(2, window position − cut height)`.
Positive means toward the spring side, negative toward the opposite groove; only at 0 do both ends of the wafer sit inside the plug.

| Key | Cut heights (1 to 5) | How far each wafer sticks out, all the way in | Wafers lined up | Wafer stopping the plug |
|---|---|---|---|---|
| Key A | `[3, 5, 1, 4, 3]` | `[0, 0, 1, 0, 0]` | 4/5 | Wafer 3 (upper groove, spring side) |
| Key B | `[3, 5, 2, 4, 3]` | `[0, 0, 0, 0, 0]` | 5/5 | None |
| Key C | `[3, 5, 3, 4, 3]` | `[0, 0, -1, 0, 0]` | 4/5 | Wafer 3 (lower groove, opposite side) |
| Key B cut on one edge per wafer (upside down) | `[3, 5, 2, 4, 3]` | `[-2.5, -0.5, -3.5, -1.5, -2.5]` | 0/5 | All five, opposite side |

On a key cut on one edge per wafer, each edge carries only the cuts for the wafers it touches; between cuts the blade keeps its uncut height of `5.5`.
Upside down, the wafers rest on the uncut edges, and all five are pulled in too far.
While the key is going in, it is moved sideways and the height of its edge is read at each wafer.
A wafer that the tip of the key has not reached does not move.

Alternating wafers that stick out upward and downward is a choice made for this model.
The 90° turn is one example; products differ.
Spring forces and friction are not calculated.
"Turn the plug" is available only when the key is all the way in and all five wafers are lined up; this is a rule of the teaching model that keeps the controls simple.

### Values for opening with tools

| Item | Value |
|---|---|
| How far the end of a wafer can move sideways in its groove | `1.2` (measured at the rim of the plug) |
| Slot offsets (1 to 5, clockwise is positive) | Example 1: `[0.5, -0.5, 1.0, 0, -1.0]`; Example 2: `[-1.0, 0.5, 0, 1.0, -0.5]` |
| How much more the plug turns after all five are set | `0.5` |
| How far the pick can move a wafer (how far it sticks out) | `-3` to `2` |

With tension, the wafer not yet set whose offset is largest in the turning direction gets pinched.
At the rim, the plug turns by "gap − offset of the pinched wafer," and with all five set, by "gap − smallest offset + 0.5."
The order of pinching and these offsets are teaching values, not measurements of a real lock.

## 📚 Reference books

Chapter 8 of IPUSIRON's *ハッカーの学校 鍵開けの教科書* explains the structure of disc (wafer) tumbler locks, covering single-sided and double-sided types.
This tool follows that chapter's part names and its main point, that the plug turns when both ends of every wafer line up with the plug's outline, and builds a double-sided model of five wafers that alternately stick out upward and downward.

- IPUSIRON, [『ハッカーの学校 鍵開けの教科書』](https://akademeia.info/?page_id=299), Data House: Chapter 8, "ディスクタンブラー錠" (disc tumbler locks), is the main reference for structure and terminology
- IPUSIRON, [『サイバー忍者入門 忍者・スパイ・軍隊・ハッカーに学ぶ フルスタック・ハッキング』](https://www.shoeisha.co.jp/book/detail/9784798187983), Shoeisha: related reading on locks and physical security, distinct from the direct sources for the model's shape

Both books are in Japanese; their original titles are retained above.

## 🔗 References for shape and motion

- [Wikipedia: Wafer tumbler lock](https://en.wikipedia.org/wiki/Wafer_tumbler_lock): the rectangular hole in each wafer; a wafer raised too little or too far stays in a groove; car locks use opposed sets of wafers and double-bitted keys.
- [Wikipedia: Disc tumbler lock](https://en.wikipedia.org/wiki/Disc_tumbler_lock): the use of "disc tumbler" for locks with rotating discs, and the distinction from wafer tumbler locks.
- [LIST Council: The Professional Locksmith Dictionary](https://www.listcouncil.org/wp-content/uploads/2022/12/LIST-Dictionary-UPDATED_12-25-22.html), [LockWiki: Wafer](https://lockwiki.com/index.php/Wafer): the names wafer tumbler and disc tumbler.
- [US5235832A](https://patents.google.com/patent/US5235832A/en): its background describes tumbler ends aligning with the plug body's periphery, and adjacent wafers pushed in opposite directions.
- [CompX Chicago: Stock Locks Catalog (PDF)](https://compx.com/resources/stocklocks_catalog_chicago.pdf): one example of a cam lock with five wafers that turns 90°, not a value for products in general.

The diagrams and program were made for this tool.
They do not reproduce figures or code from the references, and the authors and manufacturers have not verified this model.

## 🔒 Data handling and security

Interaction and calculation happen in the browser; the tool uses no input-sending API, analytics, or external libraries.
Opening the page loads static files from the hosting origin, and external links open only when you follow them.

- Saved settings: only the language and the theme, in localStorage.
- Not saved: the chosen key, a key you made, the kind of key and which way up, what the front view shows, the key position, the plug angle, the speed, which sections are open, the tension, hint, pick tip, turning direction, variation, and the wafers set in "Open with tools," the wafer changed in "Compare keys," and the choices in "Count key differs." Reloading starts over.
- Display: control values are validated, and changing text uses textContent. HTML strings are built from a fixed page structure and validated values.
- Delivery: a meta CSP limits scripts and styles to the same origin and blocks connections. Referrer-Policy is no-referrer.
- External links: links that open in a new tab use noopener and noreferrer.

If the browser blocks storage, the page still works.

## ❓ FAQ

### Why does the plug not turn with the right key?

The key stops all the way in so you can see the wafers lined up.
Press "Turn the plug."
If you cannot press it, the reason appears below the button.

### Why does a cut that is too high stop the plug?

A high cut pulls the wafer in too far, and its other end goes into the groove on the opposite side.
The housing has grooves both above and below, so a wafer pulled in too little or too far is caught in a groove and stops the plug.

### Why can the key not come out after turning?

Once the plug turns, the housing wall is right outside both ends of each wafer, so the wafers cannot move up or down.
The wafers must move for the key to come out, so turn the plug back first.
This explanation comes from the shape of this model and does not describe every product.

### Can it be used to make keys or rate a lock?

No. It has no real dimensions, manufacturer cut specifications, or real friction and strength.
It is a teaching tool for explaining the mechanism and observing what changes when conditions change.

## 🧪 Tests

With Node.js 22 or later, run the tests without installing any packages:

```sh
npm test
```

The tests check how far each wafer sticks out and the reference cases (keys A, B, and C, the two kinds of key and upside down, and partway in), how the wafers move when opening with tools (tension, the order of pinching, wafers that are set, pulling in too far and pushing back, and when the plug can turn), a lock with one wafer changed and how key differs are counted, that the two front views use the same frame and scale, the key differ picture, the controls and status texts, the CSP, saved values and external links, and the published files.
GitHub Actions runs the same tests.
Unit tests do not guarantee that the model matches real physics or that every browser displays it correctly.

To check over HTTP, run this in the project folder:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000/` in a browser.
If Python, Playwright, and Chromium are already installed, the included script retakes the screenshots of the local page.
The script does not install browsers or packages.

```sh
python scripts/capture-screenshots.py --out assets
```

## 📁 Directory structure

```text
wafer-tumbler-explorer/          # Project root
├── index.html                   # Entry page and CSP
├── app.js                       # Screen state, controls, animation
├── core.js                      # Key edges, how far each wafer sticks out, opening with tools, key differs
├── diagrams.js                  # SVG drawing of the key, side view, front views, tools, key differs
├── content.js                   # Japanese and English help, the cards of Learn, and the quiz
├── style.css                    # Styles for screen widths and themes
├── favicon.svg                  # Browser icon
├── package.json                 # Node.js test settings
├── README.md                    # Japanese description
├── README.en.md                 # English description
├── LICENSE                      # MIT license
├── CLAUDE.md                    # Specification and checks for development
├── .gitignore                   # Files excluded from Git
├── .gitattributes               # Line-ending settings
├── .nojekyll                    # Static delivery on GitHub Pages
├── .github/                     # GitHub settings
│   └── workflows/               # Automated checks
│       └── test.yml             # GitHub Actions tests
├── tests/                       # Node.js built-in tests
│   ├── core.test.cjs            # Key edges, wafer positions, key differs
│   ├── tool.test.cjs            # Opening with tools: order of pinching, setting, pulled in too far
│   ├── diagrams.test.cjs        # Diagram shapes, matching front views, key differ picture
│   ├── ui.test.cjs              # Controls, interaction, text
│   ├── learn.test.cjs           # Cards of Learn, questions and the cards that answer them, links, writing rules
│   ├── security.test.cjs        # CSP, saved values, external links
│   └── publication.test.cjs     # Published files and help
├── scripts/                     # Maintenance scripts
│   └── capture-screenshots.py   # Screenshots of the local page
└── assets/                      # Japanese screenshots
    ├── screenshot1.png          # Key B all the way in
    ├── screenshot2.png          # The plug turned 90°
    ├── screenshot3.png          # Front view showing the keyway
    ├── screenshot4.png          # Compare keys: wafer 3 upside down
    ├── screenshot5.png          # Count key differs: 100,000
    ├── screenshot6.png          # Open with tools: two wafers set, wafer 4 pinched
    ├── screenshot7.png          # Open with tools: raking with the diamond, the wrench in the front view
    ├── screenshot8.png          # Learn: the cards on the picks and the wrenches
    ├── screenshot9.png          # Quiz: question 1 answered
    └── en/                      # English screenshots
        ├── screenshot1.png      # Key B all the way in
        ├── screenshot2.png      # The plug turned 90°
        ├── screenshot3.png      # Front view showing the keyway
        ├── screenshot4.png      # Compare keys: wafer 3 upside down
        ├── screenshot5.png      # Count key differs: 100,000
        ├── screenshot6.png      # Open with tools: two wafers set, wafer 4 pinched
        ├── screenshot7.png      # Open with tools: raking with the diamond, the wrench in the front view
        ├── screenshot8.png      # Learn: the cards on the picks and the wrenches
        └── screenshot9.png      # Quiz: question 1 answered
```

## 💻 Requirements

- A browser supporting JavaScript, SVG, Pointer Events, and dialog
- Mouse, touch, or keyboard input
- Plain HTML, CSS, and JavaScript with no build step; normal use needs neither Node.js nor Python
- Node.js 22 or later for tests; Python, Playwright, and Chromium for screenshots

On a narrow screen, switch between the side view and the front view.
With reduced motion enabled, the movement is skipped and the end state is shown.

## 📄 License

Released under the MIT license; see [LICENSE](LICENSE).
The application uses no external runtime libraries.
Development tools such as Playwright, used for screenshots, follow their own licenses.

## 🛠️ About this tool

This tool is part of the Generative AI Security Tools 200 project.
The project creates and publishes security-related tools over 100 days with assistance from generative AI.

Read about the project and its other tools:

🔗 [https://akademeia.info/?page_id=44607](https://akademeia.info/?page_id=44607)

You can mark your progress with this tool on [its card at Hacking Lab Online](https://hackinglab.online/?lang=en#day135).
