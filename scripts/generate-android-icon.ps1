$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class GoldIcon {
  public static Bitmap Extract(string path) {
    using (var original = Image.FromFile(path)) {
      var bitmap = new Bitmap(1024, 1024, PixelFormat.Format32bppArgb);
      using (var g = Graphics.FromImage(bitmap)) g.DrawImage(original, 0, 0, 1024, 1024);
      var rect = new Rectangle(0, 0, 1024, 1024);
      var data = bitmap.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
      var bytes = new byte[data.Stride * 1024];
      Marshal.Copy(data.Scan0, bytes, 0, bytes.Length);
      for (int i = 0; i < bytes.Length; i += 4) {
        int chroma = bytes[i + 2] - bytes[i];
        int alpha = Math.Max(0, Math.Min(255, (chroma - 12) * 255 / 112));
        bytes[i] = 105; bytes[i+1] = 197; bytes[i+2] = 248; bytes[i+3] = (byte)alpha;
      }
      Marshal.Copy(bytes, 0, data.Scan0, bytes.Length);
      bitmap.UnlockBits(data);
      return bitmap;
    }
  }
}
'@ -ReferencedAssemblies System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$gold = [GoldIcon]::Extract((Join-Path $root 'assets\restaurant-logo.png'))
foreach ($variant in @('foreground', 'legacy')) {
  $canvas = New-Object System.Drawing.Bitmap(1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb))
  $g = [System.Drawing.Graphics]::FromImage($canvas)
  $g.Clear([System.Drawing.Color]::Transparent)
  if ($variant -eq 'legacy') { $g.Clear([System.Drawing.Color]::FromArgb(20, 21, 30)) }
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $size = if ($variant -eq 'foreground') { 737 } else { 952 }
  $offset = [int]((1024 - $size) / 2)
  $g.DrawImage($gold, $offset, $offset, $size, $size)
  $name = if ($variant -eq 'foreground') { 'android-icon-foreground.png' } else { 'android-icon-legacy.png' }
  $canvas.Save((Join-Path $root "assets\$name"), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $canvas.Dispose()
}
$gold.Dispose()
