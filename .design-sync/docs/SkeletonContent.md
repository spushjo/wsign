---
category: Overlays and feedback
related: SkeletonBar, SkeletonCircle
---
Stands in for a post while it loads. It pulses, and has the size of a short post without a picture.

- It has the background of a post and square corners. Between posts that is right. Alone, put it in a `dtf-island`, as below.
- For anything else, build a placeholder from `SkeletonBar` and `SkeletonCircle`.

```jsx
function Example() {
  const { SkeletonBar, SkeletonCircle, SkeletonContent } = window.DTF;
  return (
    <div className="dtf-island" style={{ display: 'grid', gap: 24, maxWidth: 640, padding: '20px 0', background: 'var(--theme-color-background-content)' }}>
      <SkeletonContent />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 20px' }}>
        <SkeletonCircle size={40} />
        <SkeletonBar width={160} />
      </div>
    </div>
  );
}
```
