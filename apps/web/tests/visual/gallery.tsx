// Component gallery for the visual check (feature 006). Test-only: served by the Vite dev
// server at /tests/visual/gallery.html and never part of the app build.
//
// Every drawn state of every shared component sits in a wrapper `data-target="<key>"`; the
// measured element is the wrapper's first child, or the element marked `data-gallery="<key>"`.
// Hover and focus states are applied by run.ts. `?view=dialog` shows the dialog shell alone,
// because an open modal dialog blocks the rest of the page.
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "../../src/index.css";
import { type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Field } from "../../src/components/Field";
import { Icon } from "../../src/components/Icon";
import { Modal } from "../../src/components/Modal";
import { Badge, StatusBadge } from "../../src/components/ui/badge";
import { Button } from "../../src/components/ui/button";
import { IconButton } from "../../src/components/ui/icon-button";
import { CellInput } from "../../src/components/ui/cell-input";
import { Chip } from "../../src/components/ui/chip";
import { Checkbox } from "../../src/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../../src/components/ui/dropdown-menu";
import { Input } from "../../src/components/ui/input";
import { NativeSelect, NativeSelectOption } from "../../src/components/ui/native-select";
import { SearchField } from "../../src/components/ui/search-field";
import { Segmented } from "../../src/components/ui/segmented";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeader,
  DataTableHeaderRow,
  DataTableRow,
} from "../../src/components/ui/table";
import { ToggleSwitch } from "../../src/components/ui/toggle-switch";

function T({ k, w, children }: { k: string; w?: number; children: ReactNode }) {
  return (
    <div data-target={k} style={{ width: w ?? "fit-content" }}>
      {children}
    </div>
  );
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 className="text-caption text-text-muted">{title}</h2>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 24 }}>{children}</div>
    </section>
  );
}

const noop = () => {};

function Components() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32, padding: 24 }}>
      <Row title="Button">
        <T k="button.primary">
          <Button variant="primary">
            <Icon.Plus />
            Save
          </Button>
        </T>
        <T k="button.secondary">
          <Button variant="secondary">
            <Icon.Plus />
            Discard
          </Button>
        </T>
        <T k="button.ghost">
          <Button variant="ghost">
            <Icon.Plus />
            Add set
          </Button>
        </T>
        <T k="button.danger">
          <Button variant="danger">
            <Icon.Trash />
            Delete block
          </Button>
        </T>
      </Row>

      <Row title="Icon button">
        <T k="icon-button.default">
          <IconButton aria-label="Remove">
            <Icon.X />
          </IconButton>
        </T>
        <T k="icon-button.danger">
          <IconButton tone="danger" aria-label="Delete">
            <Icon.Trash />
          </IconButton>
        </T>
      </Row>

      <Row title="Status badge">
        <T k="badge.completed">
          <StatusBadge status="COMPLETED" />
        </T>
        <T k="badge.pending">
          <StatusBadge status="PENDING" />
        </T>
        <T k="badge.missed">
          <StatusBadge status="MISSED" />
        </T>
        <T k="badge.attempted">
          <StatusBadge status="ATTEMPTED" />
        </T>
        <T k="day-type-pill">
          <Badge tone="accent">Training day</Badge>
        </T>
      </Row>

      <Row title="Cell input">
        <T k="cell-input.default" w={72}>
          <CellInput defaultValue="7" aria-label="Default" />
        </T>
        <T k="cell-input.empty" w={72}>
          <CellInput aria-label="Empty" />
        </T>
        <T k="cell-input.focus" w={72}>
          <CellInput defaultValue="7" aria-label="Focus" />
        </T>
        <T k="cell-input.error" w={72}>
          <CellInput defaultValue="-5" invalid aria-label="Error" />
        </T>
        <T k="cell-input.read-only" w={72}>
          <CellInput defaultValue="7" readOnly aria-label="Read only" />
        </T>
      </Row>

      <Row title="Checkbox and toggle">
        <T k="checkbox.checked">
          <Checkbox defaultChecked aria-label="Checked" />
        </T>
        <T k="checkbox.unchecked">
          <Checkbox aria-label="Unchecked" />
        </T>
        <T k="toggle.on">
          <ToggleSwitch defaultChecked aria-label="On" />
        </T>
        <T k="toggle.off">
          <ToggleSwitch aria-label="Off" />
        </T>
      </Row>

      <Row title="Fields">
        {(["default", "focus"] as const).map((state) => (
          <T key={state} k={`text-field.${state}`} w={320}>
            <Field label="Name">{(p) => <Input {...p} placeholder="e.g. Paused Bench Press" />}</Field>
          </T>
        ))}
        {(["default", "open"] as const).map((state) => (
          <T key={state} k={`select-field.${state}`} w={240}>
            <Field label="Equipment">
              {(p) => (
                <NativeSelect {...p} className="w-full" defaultValue="">
                  <NativeSelectOption value="" disabled>
                    Choose equipment
                  </NativeSelectOption>
                  <NativeSelectOption value="barbell">Barbell</NativeSelectOption>
                </NativeSelect>
              )}
            </Field>
          </T>
        ))}
        {(["default", "focus"] as const).map((state) => (
          <T key={state} k={`search-field.${state}`} w={480}>
            <SearchField aria-label="Search exercises" placeholder="Search exercises" />
          </T>
        ))}
      </Row>

      <Row title="Chip">
        <T k="chip.unselected">
          <Chip selected={false}>Chest</Chip>
        </T>
        <T k="chip.selected">
          <Chip selected>Chest</Chip>
        </T>
      </Row>

      <Row title="Filter">
        <T k="filter">
          <Segmented
            label="Show"
            value="all"
            onValueChange={noop}
            items={[
              { value: "all", label: "All", count: 3 },
              { value: "owned", label: "Owned", count: 2 },
              { value: "shared", label: "Shared", count: 0 },
              { value: "coached", label: "Coached", count: 1 },
            ]}
          />
        </T>
      </Row>

      <Row title="Data table">
        <T k="data-table" w={1176}>
          <DataTable>
            <DataTableHeader>
              <DataTableHeaderRow data-gallery="data-table.header">
                <DataTableHead className="flex-1">Name</DataTableHead>
                <DataTableHead className="w-[280px]">Trainee</DataTableHead>
                <DataTableHead className="w-[280px]">Coach</DataTableHead>
                <DataTableHead className="w-[200px]">Updated</DataTableHead>
                <DataTableHead className="w-[96px]"><span className="sr-only">Actions</span></DataTableHead>
              </DataTableHeaderRow>
            </DataTableHeader>
            <DataTableBody>
              <DataTableRow data-gallery="data-table.row">
                <DataTableCell className="flex-1 text-body-strong">UL UFB</DataTableCell>
                <DataTableCell className="w-[280px]">—</DataTableCell>
                <DataTableCell className="w-[280px]">—</DataTableCell>
                <DataTableCell className="w-[200px]">Dec 18, 2026</DataTableCell>
                <DataTableCell className="w-[96px] flex justify-end">
                  <IconButton aria-label="Duplicate UL UFB">
                    <Icon.Copy />
                  </IconButton>
                </DataTableCell>
              </DataTableRow>
              <DataTableRow>
                <DataTableCell className="flex-1 text-body-strong">FB X3</DataTableCell>
                <DataTableCell className="w-[280px]">trainee@example.com</DataTableCell>
                <DataTableCell className="w-[280px]">You</DataTableCell>
                <DataTableCell className="w-[200px]">Dec 16, 2026</DataTableCell>
                <DataTableCell className="w-[96px]"></DataTableCell>
              </DataTableRow>
              <DataTableRow>
                <DataTableCell className="flex-1 text-body-strong">FB X3</DataTableCell>
                <DataTableCell className="w-[280px]">—</DataTableCell>
                <DataTableCell className="w-[280px]">—</DataTableCell>
                <DataTableCell className="w-[200px]">Dec 16, 2026</DataTableCell>
                <DataTableCell className="w-[96px]"></DataTableCell>
              </DataTableRow>
            </DataTableBody>
          </DataTable>
        </T>
      </Row>

      <Row title="Menus">
        <div style={{ height: 180, width: 240 }}>
          <DropdownMenu open modal={false}>
            <DropdownMenuTrigger asChild>
              <button type="button">Status</button>
            </DropdownMenuTrigger>
            <DropdownMenuContent data-gallery="status-menu" align="start" className="w-[200px] min-w-0">
              <DropdownMenuLabel>Set status</DropdownMenuLabel>
              <DropdownMenuRadioGroup value="COMPLETED">
                <DropdownMenuRadioItem value="COMPLETED">
                  <Icon.Check className="text-primary" />
                  Completed
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="ATTEMPTED">
                  <Icon.Minus className="text-warning" />
                  Attempted
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="PENDING">
                  <Icon.Circle className="text-text-muted" />
                  Pending
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div style={{ height: 180, width: 240 }}>
          <DropdownMenu open modal={false}>
            <DropdownMenuTrigger asChild>
              <button type="button">More</button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[194px] min-w-0">
              <DropdownMenuItem data-gallery="menu-item.default">
                <Icon.Copy />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem data-gallery="menu-item.hover">
                <Icon.Copy />
                Duplicate
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Row>
    </div>
  );
}

function DialogShell() {
  return (
    <Modal
      open
      onClose={noop}
      title="New program"
      description="You can change everything later."
      width="narrow"
      footer={
        <>
          <Button variant="ghost">Cancel</Button>
          <Button variant="primary">
            <Icon.Plus />
            Create program
          </Button>
        </>
      }
    >
      <Field label="Name">{(p) => <Input {...p} defaultValue="UL UFB" />}</Field>
      <div style={{ display: "flex", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Units">
            {(p) => (
              <NativeSelect {...p} className="w-full" defaultValue="METRIC">
                <NativeSelectOption value="METRIC">Metric (kg)</NativeSelectOption>
              </NativeSelect>
            )}
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Day labels">
            {(p) => (
              <NativeSelect {...p} className="w-full" defaultValue="NUMBERED">
                <NativeSelectOption value="NUMBERED">Numbered (Day 1, Day 2)</NativeSelectOption>
              </NativeSelect>
            )}
          </Field>
        </div>
      </div>
    </Modal>
  );
}

const view = new URLSearchParams(location.search).get("view");
createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>{view === "dialog" ? <DialogShell /> : <Components />}</StrictMode>,
);
