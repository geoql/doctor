import { parseSync } from 'oxc-parser';
import { describe, expect, it } from 'vite-plus/test';

// doctor-core walks oxc-parser's ESTree output directly (options-API
// detection, nuxt.config parsing, page-indexability, scope ownership).
// oxc 0.161 split object methods into a separate `ObjectMethodProperty`
// node in its Rust AST. The ESTree shape these rules read must not change
// with it: a method shorthand is still a `Property` with `method: true`.
describe('oxc-parser ESTree contract', () => {
  const objectProperties = (source: string) => {
    const { program, errors } = parseSync('contract.ts', source);
    expect(errors).toHaveLength(0);
    const [statement] = program.body;
    if (statement?.type !== 'ExportDefaultDeclaration') {
      throw new Error('expected an export default declaration');
    }
    const declaration = statement.declaration;
    if (declaration.type !== 'ObjectExpression') {
      throw new Error('expected an object expression');
    }
    return declaration.properties;
  };

  it('keeps method shorthand as a Property with method: true', () => {
    const [data, setup] = objectProperties(
      'export default { data() { return {}; }, async setup() {} };',
    );
    expect(data).toMatchObject({
      type: 'Property',
      kind: 'init',
      method: true,
      key: { type: 'Identifier', name: 'data' },
      value: { type: 'FunctionExpression' },
    });
    expect(setup).toMatchObject({
      type: 'Property',
      method: true,
      value: { type: 'FunctionExpression', async: true },
    });
  });

  it('keeps accessors and plain values as non-method Properties', () => {
    const [accessor, value] = objectProperties(
      'export default { get name() { return "x"; }, inheritAttrs: false };',
    );
    expect(accessor).toMatchObject({
      type: 'Property',
      kind: 'get',
      method: false,
    });
    expect(value).toMatchObject({
      type: 'Property',
      kind: 'init',
      method: false,
      value: { type: 'Literal', value: false },
    });
  });
});
