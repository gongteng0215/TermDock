$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$iconProject = Split-Path $PSScriptRoot -Parent
$iconOutput = Join-Path $iconProject 'public/theme-icons'
New-Item -ItemType Directory -Path $iconOutput -Force | Out-Null

function Save-ThemeIcon([string]$Name, [System.Drawing.Image]$Image) {
  $Image.Save((Join-Path $iconOutput ($Name + '.png')), [System.Drawing.Imaging.ImageFormat]::Png)
  $sizes = @(16,24,32,48,64,128,256)
  $parts = @()
  foreach ($size in $sizes) {
    $bitmap = [System.Drawing.Bitmap]::new($size,$size)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.DrawImage($Image,0,0,$size,$size)
    $stream = [System.IO.MemoryStream]::new()
    $bitmap.Save($stream,[System.Drawing.Imaging.ImageFormat]::Png)
    $parts += ,$stream.ToArray()
    $graphics.Dispose(); $bitmap.Dispose(); $stream.Dispose()
  }
  $file = [System.IO.File]::Create((Join-Path $iconOutput ($Name + '.ico')))
  $writer = [System.IO.BinaryWriter]::new($file)
  try {
    $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]$sizes.Count)
    $offset = 6 + 16*$sizes.Count
    for ($i=0; $i -lt $sizes.Count; $i++) {
      $dimension = if ($sizes[$i] -eq 256) { 0 } else { $sizes[$i] }
      $writer.Write([byte]$dimension); $writer.Write([byte]$dimension)
      $writer.Write([byte]0); $writer.Write([byte]0)
      $writer.Write([uint16]1); $writer.Write([uint16]32)
      $writer.Write([uint32]$parts[$i].Length); $writer.Write([uint32]$offset)
      $offset += $parts[$i].Length
    }
    foreach ($part in $parts) { $writer.Write([byte[]]$part) }
  } finally { $writer.Dispose(); $file.Dispose() }
}

foreach ($entry in @(@('default','build/icon-source.png'),@('saber','src/renderer/assets/saber/saber-crest.png'))) {
  $source = [System.Drawing.Image]::FromFile((Join-Path $iconProject $entry[1]))
  $scaled = [System.Drawing.Bitmap]::new(256,256)
  $graphics = [System.Drawing.Graphics]::FromImage($scaled)
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.DrawImage($source,0,0,256,256)
  Save-ThemeIcon $entry[0] $scaled
  $graphics.Dispose(); $scaled.Dispose(); $source.Dispose()
}

foreach ($name in @('tech','industrial')) {
  $bitmap = [System.Drawing.Bitmap]::new(256,256)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $accent = if ($name -eq 'tech') { '#48E9FF' } else { '#F3B35B' }
  $fill = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#101D2A'))
  $edge = [System.Drawing.Pen]::new([System.Drawing.ColorTranslator]::FromHtml($accent),9)
  if ($name -eq 'tech') {
    $points = [System.Drawing.PointF[]]@([System.Drawing.PointF]::new(128,12),[System.Drawing.PointF]::new(230,70),[System.Drawing.PointF]::new(230,186),[System.Drawing.PointF]::new(128,244),[System.Drawing.PointF]::new(26,186),[System.Drawing.PointF]::new(26,70))
    $graphics.FillPolygon($fill,$points); $graphics.DrawPolygon($edge,$points)
    $graphics.DrawLine($edge,43,82,85,58); $graphics.DrawLine($edge,171,198,213,174)
  } else {
    $graphics.FillRectangle($fill,17,17,222,222); $graphics.DrawRectangle($edge,17,17,222,222)
    foreach ($x in @(36,220)) { foreach ($y in @(36,220)) { $graphics.DrawEllipse($edge,$x-3,$y-3,6,6) } }
    $graphics.DrawLine($edge,55,193,201,193)
  }
  $edge.Width = 14
  $edge.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $edge.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $graphics.DrawLine($edge,76,92,112,128); $graphics.DrawLine($edge,112,128,76,164)
  $graphics.DrawLine($edge,139,163,181,163)
  Save-ThemeIcon $name $bitmap
  $edge.Dispose(); $fill.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
Write-Output 'Generated four theme PNG/ICO sets.'
