import { redirect } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { prisma } from '@/lib/prisma'
import { getAuthenticatedShellData } from '@/lib/role-menu'
import { exampleRecords } from './records'

const EXAMPLE_MODULE = {
  label: 'Example Module',
  href: '/example-module',
}

async function hasExampleModuleAccess(email: string, isAdmin: boolean): Promise<boolean> {
  const membership = { customer: { email } }
  const roleWithMembership = {
    groups: { some: { group: { members: { some: membership } } } },
  }
  const directGrant = { subModuleId: null, role: roleWithMembership }

  try {
    // The relation filter ties the grant to the configured module's database ID.
    const match = await prisma.module.findUnique({
      where: {
        ...EXAMPLE_MODULE,
        parentModuleId: null,
        ...(isAdmin ? {} : { roleLinks: { some: directGrant } }),
      },
      select: { id: true },
    })

    return match !== null
  } catch (error) {
    console.error('Example module authorization lookup failed:', error)
    return false
  }
}

export default async function ExampleModulePage() {
  const { session, roles, menuSections, menuLayout } = await getAuthenticatedShellData()
  const email = session.user?.email?.toLowerCase().trim()
  const isAdmin = roles.some((role) => role.name.toLowerCase() === 'admin')

  if (!email || !(await hasExampleModuleAccess(email, isAdmin))) {
    redirect('/home')
  }

  return (
    <AppShell
      user={session.user}
      menuSections={menuSections}
      menuLayout={menuLayout}
      pageTitle={EXAMPLE_MODULE.label}
    >
      <div className="overflow-hidden rounded-lg bg-white shadow">
        <table className="w-full table-fixed text-left text-sm text-gray-700">
          <caption className="px-3 py-3 text-left font-medium text-gray-900 sm:px-4">
            Sample records
          </caption>
          <thead className="bg-gray-50 text-gray-900">
            <tr>
              <th scope="col" className="px-3 py-2 sm:px-4">Project</th>
              <th scope="col" className="px-3 py-2 sm:px-4">Team</th>
              <th scope="col" className="px-3 py-2 sm:px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {exampleRecords.map((record) => (
              <tr key={record.id}>
                <td className="break-words px-3 py-3 font-medium text-gray-900 sm:px-4">
                  {record.project}
                </td>
                <td className="break-words px-3 py-3 sm:px-4">{record.team}</td>
                <td className="break-words px-3 py-3 sm:px-4">{record.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  )
}
