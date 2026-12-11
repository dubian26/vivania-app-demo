import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { FileUpload } from "@/components/common/file-upload"

const mocks = vi.hoisted(() => ({
  uploadChunk: vi.fn(),
  getStatus: vi.fn(),
  finalize: vi.fn(),
  cancel: vi.fn(),
}))

vi.mock("@/repositories/upload-repository", () => ({
  createUploadRepo: () => mocks,
}))

const MB = 1024 * 1024
const pdf = (size: number, name = "acta.pdf") =>
  new File([new Uint8Array(size)], name, { type: "application/pdf" })

const fileInput = () =>
  document.querySelector<HTMLInputElement>("input[type=file]")!

describe("FileUpload", () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset())
    mocks.getStatus.mockResolvedValue({ uploadedBytes: 0, complete: false })
    mocks.cancel.mockResolvedValue({ id: "x", message: "" })
  })

  it("rechaza extensiones y tamaños no permitidos", async () => {
    const user = userEvent.setup({ applyAccept: false })
    render(<FileUpload maxSizeMB={1} />)

    await user.upload(fileInput(), [
      new File(["x"], "virus.exe"),
      pdf(2 * MB, "grande.pdf"),
    ])

    const alert = screen.getByRole("alert")
    expect(alert).toHaveTextContent("virus.exe")
    expect(alert).toHaveTextContent("grande.pdf")
    expect(screen.queryByRole("progressbar")).toBeNull()
    expect(mocks.uploadChunk).not.toHaveBeenCalled()
  })

  it("sube por partes de 1 MB y entrega la llave", async () => {
    const user = userEvent.setup()
    const onFileCompleted = vi.fn()
    let sent = 0
    const total = 2.5 * MB
    mocks.uploadChunk.mockImplementation(async (chunk: { start: number }) => {
      sent = Math.min(chunk.start + MB, total)
      const complete = sent === total
      return {
        fileName: "acta.pdf",
        uploadedBytes: sent,
        total,
        complete,
        key: complete ? "key-1" : null,
        type: "",
      }
    })
    render(<FileUpload onFileCompleted={onFileCompleted} />)

    await user.upload(fileInput(), pdf(total))
    await user.click(screen.getByRole("button", { name: "Subir acta.pdf" }))

    await waitFor(() =>
      expect(onFileCompleted).toHaveBeenCalledWith(
        "acta.pdf",
        "default",
        "key-1"
      )
    )
    const starts = mocks.uploadChunk.mock.calls.map(([chunk]) => chunk.start)
    expect(starts).toEqual([0, MB, 2 * MB])
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100"
    )
  })

  it("reanuda desde los bytes que ya tiene el servidor", async () => {
    const user = userEvent.setup()
    mocks.getStatus.mockResolvedValue({ uploadedBytes: MB, complete: false })
    mocks.uploadChunk.mockResolvedValue({
      fileName: "acta.pdf",
      uploadedBytes: 2 * MB,
      total: 2 * MB,
      complete: true,
      key: "key-2",
      type: "",
    })
    render(<FileUpload autoStart />)

    await user.upload(fileInput(), pdf(2 * MB))

    await waitFor(() => expect(mocks.uploadChunk).toHaveBeenCalledTimes(1))
    expect(mocks.uploadChunk.mock.calls[0][0].start).toBe(MB)
  })
})
