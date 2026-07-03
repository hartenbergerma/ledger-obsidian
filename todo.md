- use the commodity field of the .ledger file to set the default currency symbol (can still be overwritten via plugin settings). Also use the ";type: ..." settings from the file to set the default account types (can still be overwritten via plugin settings)


- In the "add to ledger" view add a "recurring" button (two arrows circling each other) next to "Add Tag"
- then user can select every x weeks/months on Monday/on the 15..
- Add button that always pushes the evaluation date to the next working day if it falls on a weekend/local holiday (let user select country in extensions settings menu)
- recurring transactions get marked in the Transactions Table similar to when a transaciton has a tag (with two arrows circling each other)
- a recurring section is added below the Transactions list where for each recurring transaction is shown sorted by their next evaluation dates
- recurring transactions are stored using ledger compatible syntax in the .ledger file in a section above the #Transactions section
- When a recurring transaction is due it can be added with one click on the item in the list to be added to the ledger file (pop up a confirmation window)
- Additionally to the accept transaction there is a "X" button. when this is clicked the user is prompted if he just wants to skip this one evaluation cycle or delete the sheduling of this transaction
- Also an edit button




- treat recurring as special kind of tag in the ledger file (dont mark the transactions added by a recurrent schedule with a "; <hash>" comment but a "; #recurring<uuid>" or similar in the same line as the rest of the tags) I also want to have the recurring symbol in the "Filter by tag" line (if there are any transactions logged with #recurring). However, dont use the "Tag" symbol + text like for other tags, but just like now use the two circling arrow symbol
- recurring edit field layout is broken w.r.t. the button for skipping holidays/weekends. Also make the button description as short as possible. If the meaning cant be made clear add a small (i) to klick
- edit recurring field by clicking on the recurring "pill" and not show a text "edit schedule" below
- Always show the "Add now" field. in the popup instead of a static date text have a date field where the user can modify the actual transaction date (the default is the sheduled date unless it is not a working day and the "not on holidays" setting was selected). The recurring transaction timing is not affected by the date the user enters here.
- even if a recurring transaction is added before its due date (using the Add now) set the next evaluation to the next regular date based on the shedule
- vertical alignment between "Add now" and delete and edit field is not perfect
- in the transactions list a tag makes the "recurrent" symbol disappear
- when I edit a transaction that was tagged with #recurrent it should not have a "Make this a recurrent transaction" button.
- When creating an recurring transaction the on the first page of "Add to ledger" I still add a date. so independent of the shedule I set on the second page a first transaciton should already be added for that date



- for regular transaciton list use same edit and delete buttons as for the recurring transactions list
- dont add a "recurring transactions" title. put them above the normal transactions in the ledger file (and above a title for the regular transactions if there is one)
- i dont need an end date setting
- what can we do about the data-holidays bundle size?
- in Add recurring transaction window the date field overlaps with the "Date" text  
- the "#recurring" tags should not show up in the tags dropdown when adding a tag to a transaction
- The workdays only check field is as wide as the whole sub-menu. make it a regular size
- The (i) for the workdays only just shows a "?" when I hover over it
- the recurring transactions table is wider than the regular transactions table



- edit and delete button dont have same spacing in transactions list as in recurring transactions. the spacing in recurring transactions is better (also make the buttons slightly wider for mobile)
- The workdays only check field is now just a slim line. just make it square
- in Add recurring transaction window the date field is very vide. just make it as wide as it needs to be to show the date
- make the "reccurance" edit window that pops up slightly wider. on mobile the "Repeat every x months" gets split over two lines otherwise. Also make the "weeks/months" and "Monday/tuesday,..." fields just as wide as they need to be for their widest option.
- on mobile show the "due" field in the recurring transactions list next to the title (like the tags in the transacitons list)
- on mobile make the edit and delete buttons in the recurring transaction list the same as in the transactions list
- The "Add now" button should become an "Add/Skip" button and the delete button is only for deleting 



    - when the user edits the date of a recurring transaction this will be the next sheduled date. this does not change how the shedule works (the user might change the next evaluation to monday in two weeks, but after that date it will e.g. be sheduled again every week on thursday)
    - The recurring transaction symbol in the "Filter by Tag" top bar and in the transactions list should have the same size as the tag symbols
    - Remove the "last week" filter from the top of the dashboard and add a "custom", where the user selects a start and end date

    - Also one question: How does filtering by last month/year/custom range affect what is shown in the recurring transactions table?
    - when transactions happen on the same date how are they ordered in the transactions list?



    - when editing an existing transaction if you add a recurrance shedule, it should not immediately create a regular transaction (since it already exists), but only create the schedule (next evaluation date is based on next shedule date after existing transaction date). Only when "Add to ledger" is used a transaction + shedule is created
    - The syntax used for recurring transactions does not match the ledger format:
    hledger check -s
    hledger: Error: /home/martin/Documents/Obsidian/Vault/transactions.ledger:55:11:
    |
    55 | ~ every 1 month on the 1    Scalable to Sparda    ; recur:iz3ygi78 next:2026-07-01 workday:no
    |           ^^^^^^^^
    unexpected "month on"
    expecting "days", "months", "quarters", "weeks", or "years"

    read the heldger documentation carefully and make sure everything is compatible
    - for some reason when a transaction is added from a recurrence sometimes additional empty lines are added to the ledger between the last and new transactions. Also transactions added with a #recurring are always sorted as the earliest transactions for that day (instead of by order in file like all other transactions) 



- search field for transactions: on the left of "Filter by tag" add a "search symbol". If it is clicked the "Filter by tag" is moved to the line below and the search symbol expands to a search bar. The search prioritizes the "Payee" field and the "Memos"
- in the transactions list the tag/recurring pill is not aligned with the center of the Payee text
- on mobile show the transactions like this in the transactions list:
Payee (tags)
date
from account ->
to account

this should give you space to make the edit and delete buttons round instead of a bit squished

However, try to keep it compact while still having a nice spacing