import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function Loans() {
    const [loans, setLoans] = useState(null);
    const [error, setError] = useState(null);
    const [pending, setPending] = useState(null);
    async function load() {
        try {
            setLoans(await api('/loans'));
        } catch (failure) {
            setError(failure);
        }
    }
    useEffect(() => { void load(); }, []);

    async function returnBook(loan) {
        setPending(loan.id_emprunt);
        setError(null);
        try {
            await api('/loans/' + loan.id_emprunt + '/return', { method: 'POST' });
            await load();
        } catch (failure) {
            setError(failure);
        } finally {
            setPending(null);
        }
    }

    return <section className="container">
        <h2>Mes emprunts</h2>
        {error?.status === 401 ? <p><Link to="/login">Connectez-vous</Link> pour consulter vos emprunts.</p> :
            error && <p role="alert">{error.message}</p>}
        {!loans && !error && <p role="status">Chargement…</p>}
        {loans?.length === 0 && <p>Votre historique est vide.</p>}
        {loans?.some(loan => loan.rappel) && <p role="status">Rappel : vous avez des livres empruntés depuis plus de 30 jours.</p>}
        {loans?.length > 0 && <div style={{ overflowX: 'auto' }}><table>
            <thead><tr>{['Livre','Emprunt','Retour prévu','Retour effectif','État','Action'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{loans.map(loan => <tr key={loan.id_emprunt}>
                <td><Link to={'/book/' + loan.id_livre}>{loan.titre}</Link></td>
                <td>{loan.date_emprunt}</td><td>{loan.date_retour_prevue}</td><td>{loan.date_retour_effective || '—'}</td>
                <td>{loan.date_retour_effective ? 'Retourné' : loan.rappel ? 'Rappel : plus de 30 jours' : loan.retard ? 'Date prévue dépassée' : 'En cours'}</td>
                <td>{!loan.date_retour_effective && <button disabled={pending !== null} onClick={() => returnBook(loan)}>Déclarer le retour</button>}</td>
            </tr>)}</tbody>
        </table></div>}
    </section>;
}
