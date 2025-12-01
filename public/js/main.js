async function deleteMovie(id) {
  if (!confirm('Delete this movie?')) return;
  const res = await fetch(`/movies/${id}/delete`, { method: 'POST' });
  if (res.ok) window.location.href = '/movies';
  else alert('Delete failed');
}
