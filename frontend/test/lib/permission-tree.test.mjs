import assert from "node:assert/strict"
import { test } from "vitest"
import { buildPermissionTree } from "../../lib/permission-tree.ts"

function permission(id, parentId = null, overrides = {}) {
  return {
    id,
    parentId,
    path: `/${id}`,
    title: id,
    type: "MENU",
    icon: null,
    order: 0,
    active: true,
    createdAt: "",
    updatedAt: "",
    ...overrides,
  }
}

const catalog = [
  permission("dashboard", null, { order: 0 }),
  permission("messages", null, { order: 1 }),
  permission("admin", null, { order: 2 }),
  permission("users", "admin", { order: 0 }),
  permission("roles", "admin", { order: 1 }),
  permission("roles-access", "roles", { type: "ACTION" }),
  permission("manage-permissions", "roles", { type: "ACTION" }),
  permission("save-permissions", "manage-permissions", { type: "ACTION" }),
]

function assigned(...ids) {
  return catalog.filter((node) => ids.includes(node.id))
}

function shape(nodes) {
  return nodes.map((node) => ({ id: node.id, children: shape(node.children) }))
}

// Mirrors the sidebar: ancestors are already included by the backend.
function sidebar(permissions) {
  return buildPermissionTree(
    permissions.filter((node) => node.type === "MENU" && node.active)
  )
}

test("Gerente: keeps ancestors, hides actions and unassigned siblings", () => {
  const permissions = assigned(
    "dashboard",
    "admin",
    "users",
    "roles",
    "roles-access",
    "manage-permissions",
    "save-permissions"
  )
  const before = structuredClone(permissions)

  assert.deepEqual(shape(sidebar(permissions)), [
    { id: "dashboard", children: [] },
    {
      id: "admin",
      children: [
        { id: "users", children: [] },
        { id: "roles", children: [] },
      ],
    },
  ])
  assert.deepEqual(permissions, before)
})

test("persisted ancestors keep the menu of a nested action visible", () => {
  assert.deepEqual(
    shape(
      sidebar(
        assigned("admin", "roles", "manage-permissions", "save-permissions")
      )
    ),
    [{ id: "admin", children: [{ id: "roles", children: [] }] }]
  )
})

test("assigning a parent does not show its unassigned children", () => {
  assert.deepEqual(shape(sidebar(assigned("admin"))), [
    { id: "admin", children: [] },
  ])
})

test("no assigned permissions produces no menu", () => {
  assert.deepEqual(sidebar([]), [])
})

test("inactive menu permissions are excluded", () => {
  assert.deepEqual(
    sidebar([permission("disabled", null, { active: false })]),
    []
  )
})

test("the editor keeps nested ACTION nodes and unselected entries", () => {
  const tree = buildPermissionTree(catalog)
  const roles = tree
    .find((node) => node.id === "admin")
    .children.find((node) => node.id === "roles")
  assert.equal(
    roles.children.find((node) => node.id === "manage-permissions").children[0]
      .id,
    "save-permissions"
  )
  assert.ok(tree.some((node) => node.id === "messages"))
})

test("a fully assigned catalog shows all menus in their order", () => {
  assert.deepEqual(shape(sidebar(catalog)), [
    { id: "dashboard", children: [] },
    { id: "messages", children: [] },
    {
      id: "admin",
      children: [
        { id: "users", children: [] },
        { id: "roles", children: [] },
      ],
    },
  ])
})
