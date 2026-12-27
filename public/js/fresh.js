// Going back in the browser shows a staff page as it is now, not as it was left.
addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
