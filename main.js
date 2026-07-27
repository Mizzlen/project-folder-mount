// SPDX-License-Identifier: MIT
"use strict";

const { Modal, Notice, Plugin, PluginSettingTab, Setting, TFolder, normalizePath } = require("obsidian");
const fs = require("fs");
const path = require("path");

const DEFAULT_DATA = { mounts: [] };

function canonicalPath(value) {
  const resolved = path.resolve(value);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function pathsOverlap(left, right) {
  const a = canonicalPath(left);
  const b = canonicalPath(right);
  const aToB = path.relative(a, b);
  const bToA = path.relative(b, a);
  const inside = (relative) => relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
  return inside(aToB) || inside(bToA);
}

function displayError(error) {
  if (error && typeof error.message === "string") return error.message;
  return String(error);
}

class TextPromptModal extends Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
    this.value = options.initialValue || "";
    this.settled = false;
  }

  onOpen() {
    this.titleEl.setText(this.options.title);
    if (this.options.description) {
      this.contentEl.createEl("p", { text: this.options.description, cls: "project-mount-description" });
    }

    new Setting(this.contentEl)
      .setName(this.options.label)
      .addText((text) => {
        text.setPlaceholder(this.options.placeholder || "");
        text.setValue(this.value);
        text.onChange((value) => (this.value = value));
        text.inputEl.addEventListener("keydown", (event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            this.accept();
          }
        });
        window.setTimeout(() => {
          text.inputEl.focus();
          text.inputEl.select();
        });
      });

    const buttons = new Setting(this.contentEl);
    buttons.addButton((button) => button.setButtonText("取消").onClick(() => this.cancel()));
    buttons.addButton((button) =>
      button
        .setButtonText("确定")
        .setCta()
        .onClick(() => this.accept())
    );
  }

  accept() {
    const value = this.value.trim();
    if (!value) {
      new Notice("请输入一个值。");
      return;
    }
    this.settled = true;
    this.close();
    this.options.resolve(value);
  }

  cancel() {
    this.settled = true;
    this.close();
    this.options.resolve(null);
  }

  onClose() {
    this.contentEl.empty();
    if (!this.settled) this.options.resolve(null);
  }
}

class ConfirmModal extends Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
    this.settled = false;
  }

  onOpen() {
    this.titleEl.setText(this.options.title);
    this.contentEl.createEl("p", { text: this.options.message });
    const buttons = new Setting(this.contentEl);
    buttons.addButton((button) => button.setButtonText("取消").onClick(() => this.finish(false)));
    buttons.addButton((button) =>
      button
        .setButtonText(this.options.confirmText || "确定")
        .setWarning()
        .onClick(() => this.finish(true))
    );
  }

  finish(value) {
    this.settled = true;
    this.close();
    this.options.resolve(value);
  }

  onClose() {
    this.contentEl.empty();
    if (!this.settled) this.options.resolve(false);
  }
}

class ProjectMountSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("project-folder-mount-settings");
    containerEl.createEl("p", {
      text: "外部目录通过系统目录联接显示在当前库中。卸载只移除入口，不删除项目目录。",
      cls: "setting-item-description"
    });

    new Setting(containerEl)
      .setName("挂载项目目录")
      .setDesc("选择外部目录并挂载到库根目录。")
      .addButton((button) =>
        button.setButtonText("选择目录").setCta().onClick(async () => {
          await this.plugin.mountProject("");
          this.display();
        })
      );

    containerEl.createEl("h3", { text: "已记录的挂载" });
    if (this.plugin.data.mounts.length === 0) {
      containerEl.createEl("p", { text: "暂无挂载。", cls: "setting-item-description" });
      return;
    }

    for (const mount of this.plugin.data.mounts) {
      new Setting(containerEl)
        .setName(mount.vaultPath)
        .setDesc(mount.targetPath)
        .addButton((button) =>
          button.setButtonText("卸载").setWarning().onClick(async () => {
            if (await this.plugin.confirmUnmount(mount)) {
              await this.plugin.unmount(mount);
              this.display();
            }
          })
        );
    }
  }
}

module.exports = class ProjectFolderMountPlugin extends Plugin {
  async onload() {
    const loaded = await this.loadData();
    this.data = {
      ...DEFAULT_DATA,
      ...(loaded || {}),
      mounts: Array.isArray(loaded && loaded.mounts) ? loaded.mounts : []
    };

    this.addCommand({
      id: "mount-project-folder",
      name: "挂载项目目录到库根目录",
      callback: () => void this.mountProject("")
    });

    this.addCommand({
      id: "mount-project-folder-at-current-location",
      name: "挂载项目目录到当前文件所在目录",
      callback: () => {
        const activeFile = this.app.workspace.getActiveFile();
        const parentPath = activeFile && activeFile.parent ? activeFile.parent.path : "";
        void this.mountProject(parentPath);
      }
    });

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        const parent = file instanceof TFolder ? file : file.parent;
        if (parent && !this.isInsideMountedFolder(parent.path)) {
          menu.addItem((item) => {
            item
              .setTitle(file instanceof TFolder ? "挂载项目目录到此处" : "挂载项目目录到所在文件夹")
              .setIcon("folder-input")
              .onClick(() => void this.mountProject(parent.path));
            if (typeof item.setSection === "function") item.setSection("project-folder-mount");
          });
        }

        const mount = this.findMount(file.path);
        if (mount) {
          menu.addItem((item) => {
            item
              .setTitle("卸载项目目录（保留原目录）")
              .setIcon("folder-minus")
              .onClick(async () => {
                if (await this.confirmUnmount(mount)) await this.unmount(mount);
              });
            if (typeof item.setSection === "function") item.setSection("project-folder-mount");
          });
        }
      })
    );

    this.addSettingTab(new ProjectMountSettingTab(this.app, this));
  }

  getVaultBasePath() {
    const adapter = this.app.vault.adapter;
    if (!adapter || typeof adapter.getBasePath !== "function") {
      throw new Error("当前库不是本地文件系统库；此插件仅支持 Obsidian 桌面版的本地库。");
    }
    return path.resolve(adapter.getBasePath());
  }

  absoluteFromVaultPath(vaultPath) {
    const segments = normalizePath(vaultPath).split("/").filter(Boolean);
    return path.join(this.getVaultBasePath(), ...segments);
  }

  findMount(vaultPath) {
    const normalized = normalizePath(vaultPath);
    return this.data.mounts.find((mount) => normalizePath(mount.vaultPath) === normalized) || null;
  }

  isInsideMountedFolder(vaultPath) {
    const normalized = normalizePath(vaultPath);
    return this.data.mounts.some((mount) => {
      const root = normalizePath(mount.vaultPath);
      return normalized === root || normalized.startsWith(`${root}/`);
    });
  }

  async askText(options) {
    return await new Promise((resolve) => new TextPromptModal(this.app, { ...options, resolve }).open());
  }

  async askConfirm(options) {
    return await new Promise((resolve) => new ConfirmModal(this.app, { ...options, resolve }).open());
  }

  getDirectoryDialog() {
    try {
      if (window.electron && window.electron.remote && window.electron.remote.dialog) {
        return window.electron.remote.dialog;
      }
    } catch (_) {}

    try {
      const electron = window.require ? window.require("electron") : require("electron");
      if (electron && electron.remote && electron.remote.dialog) return electron.remote.dialog;
    } catch (_) {}

    try {
      const remote = window.require ? window.require("@electron/remote") : require("@electron/remote");
      if (remote && remote.dialog) return remote.dialog;
    } catch (_) {}
    return null;
  }

  async chooseProjectDirectory() {
    const dialog = this.getDirectoryDialog();
    if (dialog) {
      const result = await dialog.showOpenDialog({
        title: "选择要挂载的项目目录",
        properties: ["openDirectory", "createDirectory"]
      });
      if (result.canceled || !result.filePaths || !result.filePaths[0]) return null;
      return path.resolve(result.filePaths[0]);
    }

    return await this.askText({
      title: "挂载项目目录",
      label: "项目目录的绝对路径",
      placeholder: "例如 D:\\Projects\\my-project",
      description: "未能调用系统目录选择器，请输入现有项目目录的完整路径。"
    });
  }

  validateMountName(name) {
    if (!name || name === "." || name === "..") return "挂载名称不能为空或使用点目录。";
    if (/[\\/:*?\"<>|]/.test(name)) return "挂载名称不能包含 \\ / : * ? \" < > |。";
    if (/[. ]$/.test(name)) return "挂载名称不能以点或空格结尾。";
    return null;
  }

  async mountProject(parentVaultPath) {
    try {
      const normalizedParent = normalizePath(parentVaultPath || "");
      if (this.isInsideMountedFolder(normalizedParent)) {
        throw new Error("不能在另一个挂载项目内部创建挂载；这会修改外部项目目录。");
      }

      const parentFile = normalizedParent ? this.app.vault.getAbstractFileByPath(normalizedParent) : this.app.vault.getRoot();
      if (!(parentFile instanceof TFolder)) throw new Error("挂载位置不是当前库中的文件夹。");

      const selected = await this.chooseProjectDirectory();
      if (!selected) return;
      const targetPath = path.resolve(selected);
      const targetStat = await fs.promises.stat(targetPath);
      if (!targetStat.isDirectory()) throw new Error("所选路径不是目录。");

      const vaultBase = this.getVaultBasePath();
      if (pathsOverlap(vaultBase, targetPath)) {
        throw new Error("项目目录与当前库存在包含关系，已拒绝挂载以避免递归文件树。");
      }

      let defaultName = path.basename(targetPath);
      if (!defaultName) defaultName = `Project-${path.parse(targetPath).root.replace(/[^a-zA-Z0-9]/g, "") || "Root"}`;
      const mountName = await this.askText({
        title: "设置挂载名称",
        label: "在文件树中显示的名称",
        initialValue: defaultName,
        placeholder: defaultName,
        description: `目标目录：${targetPath}`
      });
      if (!mountName) return;
      const invalidReason = this.validateMountName(mountName);
      if (invalidReason) throw new Error(invalidReason);

      const vaultPath = normalizePath(normalizedParent ? `${normalizedParent}/${mountName}` : mountName);
      const linkPath = this.absoluteFromVaultPath(vaultPath);
      try {
        await fs.promises.lstat(linkPath);
        throw new Error(`当前库中已存在“${vaultPath}”，请使用其他挂载名称。`);
      } catch (error) {
        if (error && error.code !== "ENOENT") throw error;
      }

      await fs.promises.symlink(targetPath, linkPath, process.platform === "win32" ? "junction" : "dir");
      this.data.mounts.push({
        vaultPath,
        targetPath,
        createdAt: new Date().toISOString()
      });
      await this.saveData(this.data);
      new Notice(`已挂载项目目录：${vaultPath}`);
    } catch (error) {
      const message = displayError(error);
      console.error("Project Folder Mount:", error);
      new Notice(`挂载失败：${message}`, 9000);
    }
  }

  async confirmUnmount(mount) {
    return await this.askConfirm({
      title: "卸载项目目录",
      message: `将从文件树移除“${mount.vaultPath}”。原项目目录不会被删除：${mount.targetPath}`,
      confirmText: "卸载"
    });
  }

  async unmount(mount) {
    try {
      const linkPath = this.absoluteFromVaultPath(mount.vaultPath);
      let stat;
      try {
        stat = await fs.promises.lstat(linkPath);
      } catch (error) {
        if (error && error.code === "ENOENT") {
          this.data.mounts = this.data.mounts.filter((entry) => entry !== mount);
          await this.saveData(this.data);
          new Notice("挂载入口已不存在，记录已清理。");
          return;
        }
        throw error;
      }

      if (!stat.isSymbolicLink()) {
        throw new Error("入口已不再是目录联接。为保护文件，插件拒绝删除它。");
      }

      const actualTarget = await fs.promises.readlink(linkPath);
      const resolvedActualTarget = path.resolve(path.dirname(linkPath), actualTarget);
      if (canonicalPath(resolvedActualTarget) !== canonicalPath(mount.targetPath)) {
        throw new Error("入口指向的目录已变化。为保护文件，插件拒绝删除它。");
      }

      await fs.promises.unlink(linkPath);
      this.data.mounts = this.data.mounts.filter((entry) => entry !== mount);
      await this.saveData(this.data);
      new Notice(`已卸载“${mount.vaultPath}”；原项目目录保持不变。`);
    } catch (error) {
      const message = displayError(error);
      console.error("Project Folder Mount:", error);
      new Notice(`卸载失败：${message}`, 9000);
    }
  }
};
