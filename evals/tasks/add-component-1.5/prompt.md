Librarians want to edit a book's tags on the book page. Please add a `book-tags` component, used like this:

```html
<book-tags tags="..." on-change="...(tags)"></book-tags>
```

It lists the tags, each with a Remove button, and has a text box with an Add button. No blank or duplicate tags. It reports the new list through `on-change`, and the page saves the book. Do it the way the rest of the app does things.
