import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api, dateWindow } from '../api';

export default function BookDetails() {
    const { bookId } = useParams();
    const navigate = useNavigate();
    const [book, setBook] = useState(null);
    const [role, setRole] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const { min, max } = dateWindow();
    useEffect(() => {
        let active = true;
        api('/books/' + bookId).then(([row]) => { if (active) setBook(row); })
            .catch(failure => { if (active) setError(failure.message); });
        api('/session').then(({user}) => { if (active) setRole(user.role); }).catch(() => {});
        return () => { active = false; };
    }, [bookId]);
    async function borrow(event) {
        event.preventDefault();
        const dueDate = new FormData(event.currentTarget).get('dueDate');
        setPending(true);
        setError('');
        try {
            await api('/loans', { method: 'POST', body: JSON.stringify({ bookId: Number(bookId), dueDate }) });
            navigate('/emprunts');
        } catch (failure) {
            setError(failure.message);
            if (failure.status === 409) setBook(previous => ({...previous, statut: 'emprunté'}));
        } finally {
            setPending(false);
        }
    }
    async function remove() {
        if (!window.confirm('Supprimer ce livre ?')) return;
        try {
            await api('/books/' + bookId, { method: 'DELETE' });
            navigate('/books');
        } catch (failure) {
            setError(failure.message);
        }
    }
    return <section className="container">
        {error && <p role="alert">{error}</p>}
        {!book && !error && <p role="status">Chargement…</p>}
        {book && <>
            <h2>{book.titre}</h2>
            <img className="book-image" src={book.photo_url.trim()} alt="" />
            <p>{book.auteur} · {book.date_publication} · ISBN {book.isbn}</p>
            <p>{book.description}</p>
            <p>Statut : {book.statut}</p>
            {book.statut === 'disponible' && (role ? <form onSubmit={borrow}>
                <label htmlFor="dueDate">Date de retour prévue (30 jours maximum)</label>
                <input id="dueDate" name="dueDate" type="date" min={min} max={max} required />
                <button disabled={pending}>Emprunter ce livre</button>
            </form> : <p><Link to="/login">Connectez-vous</Link> pour emprunter.</p>)}
            {role === 'admin' && <p><Link to={'/edit_book/' + bookId}>Modifier le livre</Link> <button onClick={remove}>Supprimer le livre</button></p>}
        </>}
        <Link to="/books">Retour à la liste des livres</Link>
    </section>;
}
