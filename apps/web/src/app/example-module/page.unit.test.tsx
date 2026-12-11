import { render, screen, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type AppShell from '@/components/AppShell'
import ExampleModulePage from './page'

const mocks = vi.hoisted(() => ({
  getAuthenticatedShellData: vi.fn(),
  getServerSession: vi.fn(),
  findModule: vi.fn(),
  redirect: vi.fn((path: string): never => {
    throw new Error(`Redirect to ${path}`)
  }),
  renderShell: vi.fn(),
}))

vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))
vi.mock('next-auth', () => ({ getServerSession: mocks.getServerSession }))
vi.mock('@/app/api/auth/[...nextauth]/auth-options', () => ({ authOptions: {} }))
vi.mock('@/lib/role-menu', () => ({
  getAuthenticatedShellData: mocks.getAuthenticatedShellData,
}))
vi.mock('@/lib/prisma', () => ({
  prisma: { module: { findUnique: mocks.findModule } },
}))
vi.mock('@/components/AppShell', () => ({
  default: (props: ComponentProps<typeof AppShell>) => {
    mocks.renderShell(props)
    return (
      <main>
        <h1>{props.pageTitle}</h1>
        {props.children}
      </main>
    )
  },
}))

const configuredModule = { label: 'Example Module', href: '/example-module', parentModuleId: null }
const salesUser = { name: 'Sales User', email: '  Sales@Example.com  ' }
const menuSections = [{
  id: 'example',
  label: 'Example Module',
  icon: 'workspace',
  items: [{ label: 'Example Child', href: '/example-module/child', icon: 'chevron' }],
}]

function shellData(user = salesUser, roles = [{ name: 'Sales' }]) {
  return { session: { user }, roles, menuSections, menuLayout: 'top' }
}

function expectLookupFor(email: string) {
  expect(mocks.findModule).toHaveBeenCalledExactlyOnceWith({
    where: {
      ...configuredModule,
      roleLinks: {
        some: {
          subModuleId: null,
          role: {
            groups: { some: { group: { members: { some: { customer: { email } } } } } },
          },
        },
      },
    },
    select: { id: true },
  })
}

async function expectRedirect(path: string) {
  await expect(ExampleModulePage()).rejects.toThrow(`Redirect to ${path}`)
  expect(mocks.redirect).toHaveBeenCalledExactlyOnceWith(path)
  expect(mocks.renderShell).not.toHaveBeenCalled()
}

describe('ExampleModulePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getAuthenticatedShellData.mockReset().mockResolvedValue(shellData())
    mocks.findModule.mockReset().mockResolvedValue({ id: 42 })
  })

  it('checks the exact module grant and renders a labeled sample table in the shared shell', async () => {
    render(await ExampleModulePage())

    expectLookupFor('sales@example.com')
    expect(mocks.getAuthenticatedShellData).toHaveBeenCalledBefore(mocks.findModule)
    expect(mocks.renderShell).toHaveBeenCalledWith(expect.objectContaining({
      user: salesUser,
      menuSections,
      menuLayout: 'top',
      pageTitle: 'Example Module',
    }))
    const main = screen.getByRole('main')
    const table = within(main).getByRole('table', { name: 'Sample records' })
    expect(within(main).getByRole('heading', { name: 'Example Module' })).toBeInTheDocument()
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3)
    expect(within(table).getByRole('cell', { name: 'Cedar Atlas' })).toBeInTheDocument()
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })

  it('denies a signed-in user without the direct grant even with the parent in the menu', async () => {
    const user = { name: 'General User', email: 'user@example.com' }
    mocks.getAuthenticatedShellData.mockResolvedValue(shellData(user, [{ name: 'User' }]))
    mocks.findModule.mockResolvedValue(null)

    await expectRedirect('/home')
    expectLookupFor('user@example.com')
  })

  it.each([
    { path: '/login', session: null },
    { path: '/change-password', session: { user: { ...salesUser, requiresPasswordChange: true } } },
  ])('preserves the session guard redirect to $path', async ({ path, session }) => {
    const { getAuthenticatedShellData } = await vi.importActual<typeof import('@/lib/role-menu')>(
      '@/lib/role-menu'
    )
    mocks.getServerSession.mockResolvedValue(session)
    mocks.getAuthenticatedShellData.mockImplementation(getAuthenticatedShellData)

    await expectRedirect(path)
    expect(mocks.findModule).not.toHaveBeenCalled()
  })

  it('denies a missing session email before querying the module', async () => {
    mocks.getAuthenticatedShellData.mockResolvedValue(shellData({ ...salesUser, email: '  ' }))

    await expectRedirect('/home')
    expect(mocks.findModule).not.toHaveBeenCalled()
  })

  it('denies access when the lookup fails', async () => {
    const error = new Error('database unavailable')
    mocks.findModule.mockRejectedValue(error)
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      await expectRedirect('/home')
      expect(logError).toHaveBeenCalledWith('Example module authorization lookup failed:', error)
    } finally {
      logError.mockRestore()
    }
  })

  it.each([true, false])('allows Admin only when the exact module is configured (%s)', async (configured) => {
    const admin = { name: 'Admin User', email: 'admin@example.com' }
    mocks.getAuthenticatedShellData.mockResolvedValue(shellData(admin, [{ name: 'aDmIn' }]))
    mocks.findModule.mockResolvedValue(configured ? { id: 42 } : null)

    if (configured) {
      render(await ExampleModulePage())
      expect(screen.getByRole('table', { name: 'Sample records' })).toBeInTheDocument()
    } else {
      await expectRedirect('/home')
    }

    expect(mocks.findModule).toHaveBeenCalledExactlyOnceWith({
      where: configuredModule,
      select: { id: true },
    })
  })
})
