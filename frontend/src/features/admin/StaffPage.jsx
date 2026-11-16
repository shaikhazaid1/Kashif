import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { listStaff } from './adminApi.js'
import Modal from '../../components/Modal.jsx'
import './admin.css'

const ROLE_LABELS = {
    admin: 'Admin',
    employee: 'Employee',
}

function formatDate(value) {
    return new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
}

function StaffPage() {
    const { user } = useAuth()
    const [staff, setStaff] = useState([])
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState('')
    const [isAddOpen, setIsAddOpen] = useState(false)

    useEffect(() => {
        listStaff()
            .then(setStaff)
            .catch((err) => setError(err.message))
            .finally(() => setIsLoading(false))
    }, [])

    return (
        <main className="admin-page">
            <div className="admin-page__header">
                <div>
                    <h1 className="admin-page__title">Staff</h1>
                    <p className="admin-page__subtitle">
                        Manage employee accounts, access and two-step verification.
                    </p>
                </div>
                <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => setIsAddOpen(true)}
                >
                    + Add employee
                </button>
            </div>


            {error && (
                <div className="alert alert--error" role="alert">
                    {error}
                </div>
            )}

            {isLoading ? (
                <p className="page-status" role="status">Loading staff…</p>
            ) : (
                <div className="table-wrapper">
                    <table className="table">
                        <thead>
                            <tr>
                                <th scope="col">Name</th>
                                <th scope="col">Email</th>
                                <th scope="col">Role</th>
                                <th scope="col">Status</th>
                                <th scope="col">Two-step</th>
                                <th scope="col">Created</th>
                            </tr>
                        </thead>
                        <tbody>
                            {staff.map((member) => (
                                <tr key={member.id}>
                                    <td>
                                        <span className="staff-table__name">
                                            {member.first_name} {member.last_name}
                                        </span>
                                        {member.id === user.id && (
                                            <span className="badge badge--neutral staff-table__you">You</span>
                                        )}
                                    </td>
                                    <td>{member.email}</td>
                                    <td>{ROLE_LABELS[member.role]}</td>
                                    <td>
                                        {member.is_active ? (
                                            <span className="badge badge--success">
                                                <span aria-hidden="true">●</span> Active
                                            </span>
                                        ) : (
                                            <span className="badge badge--danger">
                                                <span aria-hidden="true">●</span> Disabled
                                            </span>
                                        )}
                                    </td>
                                    <td>
                                        {member.mfa_enabled ? (
                                            <span className="badge badge--success">
                                                <span aria-hidden="true">✓</span> Enabled
                                            </span>
                                        ) : (
                                            <span className="badge badge--warning">Pending setup</span>
                                        )}
                                    </td>
                                    <td>{formatDate(member.created_at)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <Modal
                        isOpen={isAddOpen}
                        title="Add employee"
                        onClose={() => setIsAddOpen(false)}
                    >
                        <p>The form will go here.</p>
                    </Modal>
                </div>
            )}


        </main>
    )
}

export default StaffPage